import pool from '../src/config/database.js';
import databaseService from '../src/service/databaseService.js';

const userId = 1;

// Correct values from expense CSV row 2
const FIXES = [
    { name: 'BOB', balance: -11345.81 },
    { name: 'ICICI CC', balance: -399.00 },
];

async function main() {
    console.log('=== Fixing CC balances for net worth match ===\n');

    for (const { name, balance } of FIXES) {
        const [rows] = await pool.query(
            'SELECT id, name, balance FROM accounts WHERE userId=? AND name=? AND isDeleted=0',
            [userId, name]
        );
        if (!rows.length) {
            console.log(`  ${name}: not found, skipping`);
            continue;
        }
        const old = Number(rows[0].balance);
        await pool.query('UPDATE accounts SET balance=? WHERE id=?', [balance, rows[0].id]);
        console.log(`  ${name}: ${old} → ${balance}`);
    }

    const overview = await databaseService.getNetWorthOverview(userId);
    console.log('\n=== Net Worth After Fix ===');
    console.log(`  Total Assets:    ₹${overview.totalAssets.toLocaleString('en-IN')}`);
    console.log(`  Total Liabilities: ₹${overview.totalLiabilities.toLocaleString('en-IN')}`);
    console.log(`  Net Worth:       ₹${overview.netWorth.toLocaleString('en-IN')}`);
    console.log(`  Target:          ₹1,39,305.91`);
    console.log(`  Match: ${Math.abs(overview.netWorth - 139305.91) < 1 ? 'YES ✓' : 'NO — diff ₹' + (overview.netWorth - 139305.91).toFixed(2)}`);
}

main().catch(console.error).finally(() => pool.end());
