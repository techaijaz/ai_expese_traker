/**
 * Import debt CSV → party-wise netDebt (no transaction/loan rows).
 *
 * CSV columns: Name, Date, Amount, Note
 * Sign convention (matches spreadsheet):
 *   negative = taken (you borrowed)  → lowers netDebt
 *   positive = given (you lent)      → raises netDebt
 *
 * Usage:
 *   node script/import_debt.js [csvPath] [userId]
 */
import fs from 'fs';
import path from 'path';
import csv from 'csv-parser';
import pool from '../src/config/database.js';
import partyModel from '../src/model/partyModel.js';

const DEFAULT_CSV = 'c:\\Users\\LT\\Downloads\\Aijaz-Account - Debt (1).csv';

function parseAmount(amountStr) {
    if (!amountStr) return 0;
    const cleanStr = String(amountStr).replace(/["',]/g, '').trim();
    return parseFloat(cleanStr);
}

function pickDisplayName(existingName, newName) {
    // Keep the longer / more specific casing when merging duplicates
    if (!existingName) return newName.trim();
    if (newName.trim().length > existingName.length) return newName.trim();
    return existingName;
}

async function resolveUserId(explicitUserId) {
    if (explicitUserId) return Number(explicitUserId);
    const [rows] = await pool.query('SELECT id FROM users ORDER BY id ASC LIMIT 1');
    if (!rows.length) throw new Error('No users found in database');
    return rows[0].id;
}

async function getParties(userId) {
    const parties = await partyModel.findByUserId(userId, pool);
    const map = {};
    parties.forEach((p) => {
        map[p.name.toLowerCase()] = { publicId: p.publicId, name: p.name };
    });
    return map;
}

function findHeaderStart(lines) {
    for (let i = 0; i < lines.length; i++) {
        if (lines[i].startsWith('Name,Date,Amount,Note')) return i;
    }
    return -1;
}

async function aggregateFromCsv(filePath) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    const startIndex = findHeaderStart(lines);
    if (startIndex < 0) throw new Error('Could not find header row (Name,Date,Amount,Note)');

    const cleanPath = path.join(process.cwd(), 'clean_debt.csv');
    fs.writeFileSync(cleanPath, lines.slice(startIndex).join('\n'));

    /** @type {Record<string, { displayName: string, total: number, count: number }>} */
    const sums = {};

    await new Promise((resolve, reject) => {
        fs.createReadStream(cleanPath)
            .pipe(csv())
            .on('data', (data) => {
                const name = data['Name'] ? data['Name'].trim() : null;
                const amountStr = data['Amount'];
                if (!name || !amountStr) return;

                const amount = parseAmount(amountStr);
                if (Number.isNaN(amount)) return;

                const key = name.toLowerCase();
                if (!sums[key]) {
                    sums[key] = { displayName: name, total: 0, count: 0 };
                } else {
                    sums[key].displayName = pickDisplayName(sums[key].displayName, name);
                }
                sums[key].total += amount;
                sums[key].count += 1;
            })
            .on('end', resolve)
            .on('error', reject);
    });

    return sums;
}

async function main() {
    const filePath = process.argv[2] || DEFAULT_CSV;
    const userId = await resolveUserId(process.argv[3]);

    if (!fs.existsSync(filePath)) {
        console.error('File not found:', filePath);
        process.exit(1);
    }

    console.log(`Reading debt CSV: ${filePath}`);
    console.log(`User ID: ${userId}`);
    console.log('Mode: party netDebt only (no transactions / loans)\n');

    const sums = await aggregateFromCsv(filePath);

    const entries = Object.values(sums).sort((a, b) => a.displayName.localeCompare(b.displayName));
    console.log('Party-wise net debt (+ = they owe you, - = you owe them):');
    let grandTotal = 0;
    for (const { displayName, total, count } of entries) {
        console.log(`  ${displayName}: ${total.toFixed(2)} (${count} rows)`);
        grandTotal += total;
    }
    console.log(`\nNet across all parties: ${grandTotal.toFixed(2)}\n`);

    console.log('Updating parties table...');
    const existingParties = await getParties(userId);
    let updated = 0;
    let created = 0;

    for (const { displayName, total } of entries) {
        const key = displayName.toLowerCase();
        if (existingParties[key]) {
            const { publicId, name } = existingParties[key];
            await partyModel.update(publicId, userId, { netDebt: total }, pool);
            console.log(`  Updated "${name}" → netDebt ${total.toFixed(2)}`);
            updated++;
        } else {
            await partyModel.create(
                {
                    userId,
                    name: displayName,
                    relation: 'Other',
                    netDebt: total
                },
                pool
            );
            console.log(`  Created "${displayName}" → netDebt ${total.toFixed(2)}`);
            created++;
        }
    }

    console.log(`\nDone. ${updated} updated, ${created} created. Transactions table untouched.`);
}

main()
    .catch((err) => {
        console.error(err);
        process.exit(1);
    })
    .finally(() => pool.end());
