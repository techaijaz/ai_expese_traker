/**
 * Seed investment accounts + physical gold/silver assets (Option B).
 *
 * Total current portfolio target: ₹1,33,075
 *   Zerodha:        ₹81,390
 *   Gullak (app):   ₹17,620
 *   Gold 2g:        ₹29,494
 *   Silver 20g:     ₹4,570.60
 *
 * Usage:
 *   node script/import_invest.js [userId]
 */
import pool from '../src/config/database.js';
import databaseService from '../src/service/databaseService.js';
import accountModel from '../src/model/accountModel.js';
import assetModel from '../src/model/assetModel.js';

const GULLAK_TOTAL_INVESTED = 53150;
const GULLAK_TOTAL_CURRENT = 51684.6; // 17620 (app) + 34064.6 (physical)

const INVESTMENTS = [
    {
        name: 'Zerodha',
        investedAmount: 71317.51,
        currentAmount: 81390,
    },
    {
        name: 'Gullak',
        investedAmount: round2(GULLAK_TOTAL_INVESTED * (17620 / GULLAK_TOTAL_CURRENT)),
        currentAmount: 17620,
    },
];

const PHYSICAL_INVESTED_TOTAL = round2(GULLAK_TOTAL_INVESTED * (34064.6 / GULLAK_TOTAL_CURRENT));

const PHYSICAL_ASSETS = [
    {
        name: 'Physical Gold (2g)',
        type: 'GOLD',
        currentValue: 29494,
        initialValue: round2(PHYSICAL_INVESTED_TOTAL * (29494 / 34064.6)),
        description: 'Gullak se withdraw — 2g gold, aaj ke rate par',
    },
    {
        name: 'Physical Silver (20g)',
        type: 'SILVER',
        currentValue: 4570.6,
        initialValue: round2(PHYSICAL_INVESTED_TOTAL * (4570.6 / 34064.6)),
        description: 'Gullak se withdraw — 20g silver, aaj ke rate par',
    },
];

function round2(n) {
    return Math.round(n * 100) / 100;
}

async function resolveUserId(explicitUserId) {
    if (explicitUserId) return Number(explicitUserId);
    const [rows] = await pool.query('SELECT id FROM users ORDER BY id ASC LIMIT 1');
    if (!rows.length) throw new Error('No users found in database');
    return rows[0].id;
}

async function findAccountByName(userId, name) {
    const [rows] = await pool.query(
        'SELECT id, publicId, name FROM accounts WHERE userId = ? AND name = ? AND isDeleted = 0 LIMIT 1',
        [userId, name]
    );
    return rows[0] || null;
}

async function findAssetByName(userId, name) {
    const [rows] = await pool.query(
        'SELECT publicId, name FROM assets WHERE userId = ? AND name = ? AND isDeleted = 0 LIMIT 1',
        [userId, name]
    );
    return rows[0] || null;
}

async function upsertInvestment(userId, config) {
    const existing = await findAccountByName(userId, config.name);

    if (existing) {
        await pool.query(
            `UPDATE accounts SET type = 'INVESTMENT', balance = ?, investedAmount = ?, currentAmount = ?, isCash = 0
             WHERE id = ? AND userId = ?`,
            [config.currentAmount, config.investedAmount, config.currentAmount, existing.id, userId]
        );

        const [ob] = await pool.query(
            `SELECT id, publicId FROM transactions
             WHERE userId = ? AND accountId = ? AND title = 'Opening Balance' AND isDeleted = 0 LIMIT 1`,
            [userId, existing.id]
        );
        if (ob.length > 0) {
            await pool.query(
                'UPDATE transactions SET amount = ?, balanceSnapshot = ? WHERE id = ?',
                [config.investedAmount, config.investedAmount, ob[0].id]
            );
        }

        console.log(`  Updated investment: ${config.name}`);
        return existing.id;
    }

    const account = await databaseService.createAccountWithTransaction(userId, {
        name: config.name,
        type: 'INVESTMENT',
        investedAmount: config.investedAmount,
        currentAmount: config.currentAmount,
        balance: config.currentAmount,
        isCash: 0,
        isActive: 1,
        currency: 'INR',
    });

    console.log(`  Created investment: ${config.name}`);
    return account.id;
}

async function upsertPhysicalAsset(userId, config) {
    const existing = await findAssetByName(userId, config.name);

    if (existing) {
        await assetModel.update(existing.publicId, userId, {
            type: config.type,
            currentValue: config.currentValue,
            initialValue: config.initialValue,
            description: config.description,
        }, pool);
        console.log(`  Updated physical asset: ${config.name}`);
        return;
    }

    await assetModel.create({
        userId,
        name: config.name,
        type: config.type,
        currentValue: config.currentValue,
        initialValue: config.initialValue,
        acquiredAt: new Date('2025-07-01'),
        description: config.description,
    }, pool);

    console.log(`  Created physical asset: ${config.name}`);
}

async function main() {
    const userId = await resolveUserId(process.argv[2]);

    console.log('=== Investment Import (Option B) ===');
    console.log(`User ID: ${userId}\n`);

    console.log('--- Investment accounts ---');
    for (const inv of INVESTMENTS) {
        await upsertInvestment(userId, inv);
    }

    console.log('\n--- Physical assets (no bank link) ---');
    for (const asset of PHYSICAL_ASSETS) {
        await upsertPhysicalAsset(userId, asset);
    }

    const [investAccounts] = await pool.query(
        `SELECT name, investedAmount, balance, currentAmount FROM accounts
         WHERE userId = ? AND type = 'INVESTMENT' AND isDeleted = 0 ORDER BY name`,
        [userId]
    );
    const [physicalAssets] = await pool.query(
        `SELECT name, type, initialValue, currentValue FROM assets
         WHERE userId = ? AND isDeleted = 0 ORDER BY name`,
        [userId]
    );

    let investCurrent = 0;
    let physicalCurrent = 0;

    console.log('\n=== Summary ===');
    console.log('Investments:');
    investAccounts.forEach((a) => {
        investCurrent += Number(a.balance);
        console.log(
            `  ${a.name}: invested=₹${Number(a.investedAmount).toLocaleString('en-IN')}, current=₹${Number(a.balance).toLocaleString('en-IN')}`
        );
    });

    console.log('Physical assets:');
    physicalAssets.forEach((a) => {
        physicalCurrent += Number(a.currentValue);
        console.log(
            `  ${a.name} (${a.type}): cost=₹${Number(a.initialValue).toLocaleString('en-IN')}, current=₹${Number(a.currentValue).toLocaleString('en-IN')}`
        );
    });

    const total = investCurrent + physicalCurrent;
    console.log(`\nTotal investment portfolio: ₹${total.toLocaleString('en-IN')} (target ₹1,33,075)`);
    console.log('\n✅ Done.');
}

main()
    .catch((err) => {
        console.error('Fatal error:', err);
        process.exit(1);
    })
    .finally(() => pool.end());
