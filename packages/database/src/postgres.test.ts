import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { RecordCipher } from '@fin/privacy';
import { PostgresRepository } from './repository';
const url = process.env.TEST_DATABASE_URL;
// Every run creates its own isolated schema. Never point tests at a production database.
describe.skipIf(!url)('PostgreSQL encrypted repository integration', () => {
  const schema = `fin_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new Pool({connectionString: url, max: 1});
  let pool: Pool;
  let repository: PostgresRepository;
  const owner = randomUUID();
  beforeAll(async () => {
    await admin.query(`CREATE SCHEMA ${schema}`);
    pool = new Pool({connectionString: url, max: 3, options: `-c search_path=${schema}`});
    await pool.query(await readFile('packages/database/migrations/0001_initial.sql', 'utf8'));
    repository = new PostgresRepository(pool, owner, new RecordCipher({test: Buffer.alloc(32, 1).toString('base64')}, 'test'));
  });
  afterAll(async () => {
    if (pool) await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  });
  it('persists only ciphertext, serializes concurrent writes, rolls back, and deletes', async () => {
    const makeAccount = () => ({id: randomUUID(), label: 'Chequing' as const, balance: 123456,
      currency: 'CAD' as const, asOf: '2026-12-31'});
    await Promise.all([repository.update(s => s.accounts.push(makeAccount())), repository.update(s => s.accounts.push(makeAccount()))]);
    expect((await repository.read()).accounts).toHaveLength(2);
    const first = {...makeAccount(), id: 'ffffffff-ffff-4fff-8fff-ffffffffffff'};
    const second = {...makeAccount(), id: '11111111-1111-4111-8111-111111111111'};
    await repository.update(s => { s.accounts = [first, second]; });
    expect((await repository.read()).accounts.map(account => account.id)).toEqual([first.id, second.id]);
    await repository.update(s=>{
      s.transactions.push({id:randomUUID(),accountId:first.id,merchant:'Netflix',source:'csv',reconciled:false,
        evidence:{sourceImportId:randomUUID(),page:1,verified:true,merchantName:'Fable Works',description:'Synthetic Fixture'},
        date:'2026-12-01',kind:'expense',category:'other',amount:-500,currency:'CAD',occurrence:1});
      s.imports.push({id:randomUUID(),accountId:first.id,currency:'CAD',statement:{
        from:'2026-12-01',to:'2026-12-31',periodSource:'statement',openingBalance:99999,closingBalance:99499}});
    });
    const decoded = await repository.read();
    expect(decoded.transactions[0].evidence?.merchantName).toBe('Fable Works');
    expect(decoded.transactions[0].merchant).toBe('Netflix');
    expect(decoded.imports[0].statement.closingBalance).toBe(99499);
    const raw = await pool.query('SELECT payload FROM financial_records');
    expect(JSON.stringify(raw.rows)).not.toContain('123456');
    expect(JSON.stringify(raw.rows)).not.toContain('Chequing');
    expect(JSON.stringify(raw.rows)).not.toMatch(/Fable Works|Synthetic Fixture|Netflix|closingBalance|openingBalance|merchant|2026-12-01/);
    expect(raw.rows[0].payload).toHaveProperty('ciphertext');
    await expect(repository.update(s => { s.accounts.push(makeAccount()); throw new Error('rollback'); })).rejects.toThrow();
    expect((await repository.read()).accounts).toHaveLength(2);
    const other = new PostgresRepository(pool, randomUUID(), new RecordCipher({test: Buffer.alloc(32, 1).toString('base64')}, 'test'));
    expect((await other.read()).accounts).toHaveLength(0);
    await repository.deleteAll();
    expect((await repository.read()).accounts).toEqual([]);
    expect((await pool.query('SELECT * FROM audit_events WHERE user_id=$1', [owner])).rowCount).toBe(0);
  });
});
