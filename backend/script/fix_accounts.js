import pool from '../src/config/database.js';

const userId = 1;

async function fixAccounts() {
    // Fix KOTAK and UBI types
    await pool.query("UPDATE accounts SET type='BANK' WHERE name IN ('KOTAK','UBI') AND userId=?", [userId]);
    console.log('Fixed KOTAK and UBI account types');

    // Merge BOB CC into BOB (BOB CC is duplicate)
    const [bobcc] = await pool.query('SELECT id FROM accounts WHERE name="BOB CC" AND userId=?', [userId]);
    const [bob] = await pool.query('SELECT id FROM accounts WHERE name="BOB" AND userId=?', [userId]);
    if (bobcc.length > 0 && bob.length > 0) {
        await pool.query('UPDATE transactions SET accountId=? WHERE accountId=? AND userId=?', [bob[0].id, bobcc[0].id, userId]);
        await pool.query('DELETE FROM accounts WHERE id=?', [bobcc[0].id]);
        console.log('Merged BOB CC transactions into BOB, deleted BOB CC');
    }

    // Merge ICICI into ICICI CC (ICICI is duplicate alias)
    const [icici] = await pool.query('SELECT id FROM accounts WHERE name="ICICI" AND userId=?', [userId]);
    const [icicicc] = await pool.query('SELECT id FROM accounts WHERE name="ICICI CC" AND userId=?', [userId]);
    if (icici.length > 0 && icicicc.length > 0) {
        await pool.query('UPDATE transactions SET accountId=? WHERE accountId=? AND userId=?', [icicicc[0].id, icici[0].id, userId]);
        await pool.query('DELETE FROM accounts WHERE id=?', [icici[0].id]);
        console.log('Merged ICICI transactions into ICICI CC, deleted ICICI');
    }

    // Remove CASH account entry (created by income CSV, but already have CASH)
    // Actually, let's check if CASH type is proper
    await pool.query("UPDATE accounts SET isCash=1, type='CASH' WHERE name='CASH' AND userId=?", [userId]);

    // Show final state
    const [accs] = await pool.query(
        'SELECT id, name, type, balance, creditLimit FROM accounts WHERE userId=? AND isDeleted=0 ORDER BY name',
        [userId]
    );
    console.log('\nFinal accounts:');
    accs.forEach(a => {
        let line = `  [${a.id}] ${a.name} (${a.type}): balance=₹${Number(a.balance).toLocaleString('en-IN')}`;
        if (a.creditLimit) line += `, limit=₹${Number(a.creditLimit).toLocaleString('en-IN')}`;
        console.log(line);
    });

    pool.end();
}

fixAccounts().catch(err => { console.error(err); pool.end(); });
