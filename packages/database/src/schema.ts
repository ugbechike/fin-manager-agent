import { pgTable, text, timestamp, jsonb, primaryKey, index } from 'drizzle-orm/pg-core';
import type { EncryptedEnvelope } from '@fin/privacy';
export const authorizedUsers = pgTable('authorized_users', {
  id: text('id').primaryKey(), createdAt: timestamp('created_at', {withTimezone: true}).defaultNow().notNull(),
});
// Kind-discriminated records keep every sensitive payload encrypted. IDs and kinds are non-sensitive metadata.
export const financialRecords = pgTable('financial_records', {
  userId: text('user_id').notNull().references(() => authorizedUsers.id, {onDelete: 'cascade'}),
  kind: text('kind').notNull(), id: text('id').notNull(),
  payload: jsonb('payload').$type<EncryptedEnvelope>().notNull(),
}, table => [primaryKey({columns: [table.userId, table.kind, table.id]}), index('records_user_kind').on(table.userId, table.kind)]);
export const auditEvents = pgTable('audit_events', {
  id: text('id').primaryKey(), userId: text('user_id').notNull().references(() => authorizedUsers.id, {onDelete: 'cascade'}),
  action: text('action').notNull(), createdAt: timestamp('created_at', {withTimezone: true}).defaultNow().notNull(),
});
