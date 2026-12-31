import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod/v3';
import { RecordCipher, cipherFromEnvironment } from '@fin/privacy';
import { authorizedUsers, financialRecords, auditEvents } from './schema';
import { emptyState, Repository, State, StateSchema, validateUpdate } from './state';

type StoredRecord = typeof financialRecords.$inferSelect;
const kinds = new Set(Object.keys(emptyState()));
const StoredValue = z.object({recordFormat: z.literal(1), position: z.number().int().nonnegative(), value: z.unknown()}).strict();
function decode(rows: StoredRecord[], cipher: RecordCipher): State {
  const result = emptyState();
  const decoded = rows.filter(row => kinds.has(row.kind)).map(row => {
    const raw = cipher.decrypt(row.payload, `${row.userId}/${row.kind}/${row.id}`);
    const wrapped = typeof raw === 'object' && raw !== null && 'recordFormat' in raw;
    const stored = wrapped ? StoredValue.parse(raw) : {position: 0, value: raw};
    return {kind: row.kind as keyof State, id: row.id, ...stored};
  }).sort((a, b) => a.kind.localeCompare(b.kind) || a.position - b.position || a.id.localeCompare(b.id));
  for (const {kind, value} of decoded) {
    if (kind === 'income' || kind === 'baseline') Object.assign(result, {[kind]: value});
    else (result[kind] as unknown[]).push(value);
  }
  const validated = StateSchema.parse(result);
  validated.plans.sort((a, b) => a.version - b.version);
  validated.transactions.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  validated.conversations.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  return validated;
}
function encode(state: State, userId: string, cipher: RecordCipher): StoredRecord[] {
  const records: StoredRecord[] = [];
  for (const [kind, values] of Object.entries(state)) {
    const orderedValues = Array.isArray(values) ? values : values ? [values] : [];
    for (const [position, value] of orderedValues.entries()) {
      const id = 'id' in value ? String(value.id) : 'singleton';
      records.push({userId, kind, id, payload: cipher.encrypt({recordFormat: 1, position, value}, `${userId}/${kind}/${id}`)});
    }
  }
  return records;
}
export class PostgresRepository implements Repository {
  private readonly db;
  constructor(private readonly pool: Pool, private readonly userId: string, private readonly cipher: RecordCipher) {
    this.db = drizzle(pool);
  }
  async read(): Promise<State> {
    const rows = await this.db.select().from(financialRecords).where(eq(financialRecords.userId, this.userId));
    return decode(rows, this.cipher);
  }
  async update<T>(mutate: (state: State) => T | Promise<T>): Promise<T> {
    return this.db.transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${this.userId}, 0))`);
      await tx.insert(authorizedUsers).values({id: this.userId}).onConflictDoNothing();
      const before = decode(await tx.select().from(financialRecords).where(eq(financialRecords.userId, this.userId)), this.cipher);
      const draft = structuredClone(before);
      const result = await mutate(draft);
      const validated = validateUpdate(before, draft);
      await tx.delete(financialRecords).where(eq(financialRecords.userId, this.userId));
      const rows = encode(validated, this.userId, this.cipher);
      // Bound SQL parameter counts for statement history imports.
      for (let offset = 0; offset < rows.length; offset += 500) await tx.insert(financialRecords).values(rows.slice(offset, offset + 500));
      await tx.insert(auditEvents).values({id: randomUUID(), userId: this.userId, action: 'state-updated'});
      return result;
    });
  }
  async deleteAll(): Promise<void> {
    await this.db.transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${this.userId}, 0))`);
      await tx.delete(authorizedUsers).where(eq(authorizedUsers.id, this.userId));
    });
  }
  async onModuleDestroy(): Promise<void> { await this.close(); }
  async close(): Promise<void> { await this.pool.end(); }
}
export function createRepository(env: NodeJS.ProcessEnv = process.env): Repository {
  if (!env.DATABASE_URL || !env.ALLOWED_USER_ID) throw new Error('Configure DATABASE_URL and ALLOWED_USER_ID');
  const url = new URL(env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('DATABASE_URL must be PostgreSQL');
  const cipher = cipherFromEnvironment(env);
  return new PostgresRepository(new Pool({connectionString: env.DATABASE_URL, max: 5,
    connectionTimeoutMillis: 5000, statement_timeout: 15000, idle_in_transaction_session_timeout: 20000}), env.ALLOWED_USER_ID, cipher);
}
