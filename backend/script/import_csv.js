import fs from 'fs';
import csv from 'csv-parser';
import pool from '../src/config/database.js';
import transactionModel from '../src/model/transactionModel.js';
import accountModel from '../src/model/accountModel.js';

const userId = 1; // Aijaz

// Account config from CSV header rows 1-3
// Row 2 = current balance, Row 3 (for CC) = total spent (limit - balance = spent shown)
const ACCOUNT_CONFIG = {
    'KOTAK':    { type: 'BANK',  balance: 5408.55,    creditLimit: null,    isCash: 0 },
    'UBI':      { type: 'BANK',  balance: 1404.43,    creditLimit: null,    isCash: 0 },
    'CASH':     { type: 'CASH',          balance: 1250.00,    creditLimit: null,    isCash: 1 },
    'KOTAK CC': { type: 'CREDIT_CARD',   balance: -65060.35,  creditLimit: 641000,  isCash: 0 },
    'SBI CC':   { type: 'CREDIT_CARD',   balance: -16121.38,  creditLimit: 386000,  isCash: 0 },
    'ICICI CC': { type: 'CREDIT_CARD',   balance: -399.00,    creditLimit: 100000,  isCash: 0 },
    'BOB':      { type: 'CREDIT_CARD',   balance: -11345.81,  creditLimit: 200000,  isCash: 0 },
    'BOB CC':   { type: 'CREDIT_CARD',   balance: -11345.81,  creditLimit: 200000,  isCash: 0 },
    'ICICI':    { type: 'CREDIT_CARD',   balance: -399.00,    creditLimit: 100000,  isCash: 0 },
};

async function getCategoryIds() {
    const [rows] = await pool.query("SELECT id, name FROM categories WHERE isDeleted = 0 AND name IN ('Income', 'Expense')");
    const ids = {};
    rows.forEach(r => {
        if (r.name.toLowerCase() === 'income') ids.income = r.id;
        if (r.name.toLowerCase() === 'expense') ids.expense = r.id;
    });
    return ids;
}

async function getAccounts() {
    const [rows] = await pool.query('SELECT id, name FROM accounts WHERE userId = ? AND isDeleted = 0', [userId]);
    const accounts = {};
    rows.forEach(r => {
        accounts[r.name.toLowerCase()] = r.id;
    });
    return accounts;
}

async function ensureAccount(name, accountsMap) {
    const lowerName = name.toLowerCase();
    if (accountsMap[lowerName]) {
        return accountsMap[lowerName];
    }
    
    console.log(`Creating account: ${name}`);
    
    // Check config for predefined account settings
    const config = ACCOUNT_CONFIG[name] || ACCOUNT_CONFIG[name.toUpperCase()];
    
    let type = 'OTHER';
    let balance = 0;
    let creditLimit = null;
    let isCash = 0;

    if (config) {
        type = config.type;
        balance = config.balance;
        creditLimit = config.creditLimit;
        isCash = config.isCash;
    } else {
        // Fallback detection
        if (lowerName.includes('cc') || lowerName.includes('credit')) type = 'CREDIT_CARD';
        else if (lowerName.includes('cash')) { type = 'CASH'; isCash = 1; }
        else type = 'BANK';
    }

    const accountData = {
        userId,
        name,
        type,
        isCash,
        balance: 0, // Start at 0, we'll set final balance after import
        isActive: 1,
        currency: 'INR'
    };

    if (creditLimit !== null) {
        accountData.creditLimit = creditLimit;
    }

    const newAccount = await accountModel.create(accountData, pool);

    accountsMap[lowerName] = newAccount.id;
    return newAccount.id;
}

function parseDate(dateStr) {
    if (!dateStr) return new Date();
    // Assuming DD/MM/YYYY
    const parts = dateStr.split('/');
    if (parts.length === 3) {
        return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
    }
    return new Date(dateStr);
}

function parseAmount(amountStr) {
    if (!amountStr) return 0;
    return parseFloat(amountStr.replace(/,/g, ''));
}

async function importCSV(filePath, type, categoryId, accountsMap) {
    return new Promise((resolve, reject) => {
        const results = [];

        fs.createReadStream(filePath)
            .pipe(csv({
                mapHeaders: ({ header }) => header.trim(),
                skipLines: 0
            }))
            .on('data', (data) => {
                if (data['Date'] && data['Amount'] && data['Account'] && data['Account'].trim() !== '') {
                    results.push(data);
                }
            })
            .on('end', async () => {
                console.log(`Finished reading ${filePath}, found ${results.length} valid rows.`);
                let imported = 0;
                let skipped = 0;
                for (const row of results) {
                    try {
                        const accountName = row['Account'].trim();
                        if (!accountName) { skipped++; continue; }

                        const accountId = await ensureAccount(accountName, accountsMap);
                        const amount = parseAmount(row['Amount']);
                        const date = parseDate(row['Date']);
                        const note = row['Note'] ? row['Note'].trim() : '';

                        if (isNaN(amount) || amount === 0) { skipped++; continue; }

                        await transactionModel.create({
                            userId,
                            accountId,
                            categoryId,
                            amount,
                            type,
                            date,
                            title: note || type,
                            notes: '',
                        }, pool);
                        imported++;
                    } catch (err) {
                        console.error(`Error processing row:`, row, err.message);
                        skipped++;
                    }
                }
                console.log(`${type}: imported=${imported}, skipped=${skipped}`);
                resolve();
            })
            .on('error', reject);
    });
}

async function main() {
    try {
        console.log('=== CSV Import Script ===');
        console.log('User ID:', userId);

        const categoryIds = await getCategoryIds();
        console.log('Categories:', categoryIds);

        if (!categoryIds.income || !categoryIds.expense) {
            console.error('Could not find Income or Expense category IDs');
            const [inc] = await pool.query("INSERT INTO categories (userId, name, type) VALUES (?, 'Income', 'income')", [userId]);
            categoryIds.income = inc.insertId;
            const [exp] = await pool.query("INSERT INTO categories (userId, name, type) VALUES (?, 'Expense', 'expense')", [userId]);
            categoryIds.expense = exp.insertId;
            console.log('Created categories:', categoryIds);
        }

        const accountsMap = await getAccounts();
        
        // Pre-create all accounts from config
        console.log('\n--- Creating accounts ---');
        for (const [name, config] of Object.entries(ACCOUNT_CONFIG)) {
            // Skip aliases
            if (name === 'ICICI' || name === 'BOB CC') continue;
            await ensureAccount(name, accountsMap);
        }

        // Income CSV
        const incomePath = 'c:\\Users\\LT\\Downloads\\Aijaz-Account - Income (1).csv';
        if (fs.existsSync(incomePath)) {
            console.log('\n--- Importing Income ---');
            await importCSV(incomePath, 'income', categoryIds.income, accountsMap);
        } else {
            console.log('Income file not found:', incomePath);
        }

        // Expense CSV - needs header cleanup (data starts from row 3 with Month,Date,Amount,Account,Note)
        const expPath = 'c:\\Users\\LT\\Downloads\\Aijaz-Account - Expence (1).csv';
        if (fs.existsSync(expPath)) {
            console.log('\n--- Importing Expense ---');
            
            const content = fs.readFileSync(expPath, 'utf8');
            const lines = content.split('\n');
            let startIndex = 0;
            for (let i = 0; i < lines.length; i++) {
                if (lines[i].startsWith('Month,Date,Amount,Account,Note')) {
                    startIndex = i;
                    break;
                }
            }
            const cleanContent = lines.slice(startIndex).join('\n');
            const cleanPath = 'clean_expense.csv';
            fs.writeFileSync(cleanPath, cleanContent);
            console.log(`Stripped first ${startIndex} header rows. Clean file: ${cleanPath}`);

            await importCSV(cleanPath, 'expense', categoryIds.expense, accountsMap);
        } else {
            console.log('Expense file not found:', expPath);
        }

        // Update account balances from config (final correct balances)
        console.log('\n--- Setting final account balances ---');
        for (const [name, config] of Object.entries(ACCOUNT_CONFIG)) {
            if (name === 'ICICI' || name === 'BOB CC') continue;
            const lowerName = name.toLowerCase();
            const accountId = accountsMap[lowerName];
            if (accountId) {
                await pool.query(
                    'UPDATE accounts SET balance = ?, type = ? WHERE id = ? AND userId = ?',
                    [config.balance, config.type, accountId, userId]
                );
                console.log(`  ${name}: balance set to ${config.balance}, type=${config.type}`);
            }
        }

        // Backfill opening-balance transactions so UI edits don't double-count
        console.log('\n--- Backfilling opening balance transactions ---');
        const [catRows] = await pool.query(
            "SELECT id FROM categories WHERE userId=? AND name='Opening Balance' AND isDeleted=0 LIMIT 1",
            [userId]
        );
        let openingCatId = catRows[0]?.id;
        if (!openingCatId) {
            const [ins] = await pool.query(
                "INSERT INTO categories (userId, name, type, icon) VALUES (?, 'Opening Balance', 'INCOME', '🏁')",
                [userId]
            );
            openingCatId = ins.insertId;
        }

        for (const [name, config] of Object.entries(ACCOUNT_CONFIG)) {
            if (name === 'ICICI' || name === 'BOB CC') continue;
            const accountId = accountsMap[name.toLowerCase()];
            if (!accountId || config.balance === 0) continue;

            const [existing] = await pool.query(
                "SELECT id FROM transactions WHERE userId=? AND accountId=? AND title='Opening Balance' AND isDeleted=0 LIMIT 1",
                [userId, accountId]
            );
            if (existing.length > 0) continue;

            const isCC = config.type === 'CREDIT_CARD';
            await transactionModel.create({
                userId,
                accountId,
                type: isCC ? 'expense' : 'income',
                amount: Math.abs(config.balance),
                title: 'Opening Balance',
                date: new Date('2022-05-01'),
                categoryId: openingCatId,
                notes: 'Imported opening balance from spreadsheet',
                balanceSnapshot: config.balance,
            }, pool);
            console.log(`  ${name}: opening balance txn created`);
        }

        // Summary
        const [txSummary] = await pool.query(
            'SELECT type, COUNT(*) as cnt, SUM(amount) as total FROM transactions WHERE userId = ? AND isDeleted = 0 GROUP BY type',
            [userId]
        );
        console.log('\n=== Import Summary ===');
        txSummary.forEach(row => {
            console.log(`  ${row.type}: ${row.cnt} transactions, total: ₹${Number(row.total).toLocaleString('en-IN')}`);
        });

        const [accSummary] = await pool.query(
            'SELECT name, type, balance, creditLimit FROM accounts WHERE userId = ? AND isDeleted = 0 ORDER BY name',
            [userId]
        );
        console.log('\n=== Account Summary ===');
        accSummary.forEach(a => {
            let line = `  ${a.name} (${a.type}): balance=₹${Number(a.balance).toLocaleString('en-IN')}`;
            if (a.creditLimit) line += `, limit=₹${Number(a.creditLimit).toLocaleString('en-IN')}`;
            console.log(line);
        });

        console.log('\n✅ Import complete.');
    } catch (err) {
        console.error('Fatal error:', err);
    } finally {
        pool.end();
    }
}

main();
