import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const guestbook = sqliteTable('guestbook', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  clientId: text('client_id').notNull().unique(),
  name: text('name').notNull(),
  message: text('message').notNull(),
  createdAt: text('created_at').notNull(),
});
