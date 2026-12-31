import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Pool } from 'pg';
async function migrate(): Promise<void> {
  if (!process.env.DATABASE_URL) throw new Error('Configure DATABASE_URL before migrations');
  const pool = new Pool({connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 5000});
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('fin-manager-migrations', 0))");
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const existing = await client.query('SELECT version FROM schema_migrations WHERE version = $1', ['0001_initial']);
    if (!existing.rowCount) {
      await client.query(await readFile(resolve(process.cwd(), 'packages/database/migrations/0001_initial.sql'), 'utf8'));
      await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', ['0001_initial']);
    }
    await client.query('COMMIT');
    process.stdout.write('Database migration complete.\n');
  } catch {
    await client.query('ROLLBACK');
    throw new Error('Database migration failed; check connection and schema permissions');
  } finally { client.release(); await pool.end(); }
}
migrate().catch(() => { process.stderr.write('Database migration failed.\n'); process.exitCode = 1; });
