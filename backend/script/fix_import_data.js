import pool from '../src/config/database.js';

const userId = 1;

// Correct balances from CSV header row 2
const CORRECT_BALANCES = {
    'KOTAK': 5408.55,
    'UBI': 1404.43,
    'CASH': 1250.00,
    'KOTAK CC': -65060.35,
    'SBI CC': -16121.38,
    'ICICI CC': -399.00,
    'BOB': -11345.81,
};

async function main() {
    console.log('=== Fixing import data ===\n');

    // 1. Fix bank account types (import used invalid BANK_ACCOUNT / empty type)
    const [bankFix] = await pool.query(
        "UPDATE accounts SET type='BANK' WHERE name IN ('KOTAK','UBI') AND userId=? AND (type='' OR type='BANK_ACCOUNT' OR type IS NULL)",
        [userId]
    );
    console.log(`Fixed bank account types: ${bankFix.affectedRows} rows`);

    // 2. Fix doubled credit card balances
    const ccNames = ['KOTAK CC', 'SBI CC', 'ICICI CC', 'BOB'];
    for (const name of ccNames) {
        const correctBalance = CORRECT_BALANCES[name];
        const [rows] = await pool.query(
            'SELECT id, name, balance FROM accounts WHERE name=? AND userId=? AND isDeleted=0',
            [name, userId]
        );
        if (rows.length === 0) continue;
        const acc = rows[0];
        const current = Number(acc.balance);
        if (Math.abs(current - correctBalance) < 0.01) {
            console.log(`  ${name}: already correct (${current})`);
            continue;
        }
        await pool.query('UPDATE accounts SET balance=? WHERE id=?', [correctBalance, acc.id]);
        console.log(`  ${name}: ${current} → ${correctBalance}`);
    }

    // 3. Show final state
    const [accs] = await pool.query(
        'SELECT id, name, type, balance, creditLimit FROM accounts WHERE userId=? AND isDeleted=0 ORDER BY name',
        [userId]
    );
    console.log('\n=== Final accounts ===');
    accs.forEach((a) => {
        let line = `  [${a.id}] ${a.name} (${a.type || 'MISSING'}): ₹${Number(a.balance).toLocaleString('en-IN')}`;
        if (a.creditLimit) line += `, limit=₹${Number(a.creditLimit).toLocaleString('en-IN')}`;
        console.log(line);
    });

    pool.end();
}

main().catch((err) => {
    console.error(err);
    pool.end();
});
