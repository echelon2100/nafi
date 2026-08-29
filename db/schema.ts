import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull(),
  email: text('email').notNull().default(''),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  mustChangePassword: integer('must_change_password', { mode: 'boolean' }).notNull().default(false),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
}, (table) => [uniqueIndex('idx_users_username').on(table.username)]);

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(),
}, (table) => [
  uniqueIndex('idx_sessions_token_hash').on(table.tokenHash),
  index('idx_sessions_user_id').on(table.userId),
  index('idx_sessions_expires_at').on(table.expiresAt),
]);

export const loginAttempts = sqliteTable('login_attempts', {
  key: text('key').primaryKey(),
  attempts: integer('attempts').notNull().default(0),
  windowStartedAt: integer('window_started_at').notNull(),
});

export const activityLogs = sqliteTable('activity_logs', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  userName: text('user_name').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  vehicleId: text('vehicle_id').notNull().default(''),
  detail: text('detail').notNull().default(''),
  createdAt: text('created_at').notNull(),
}, (table) => [
  index('idx_activity_logs_vehicle_id').on(table.vehicleId),
  index('idx_activity_logs_created_at').on(table.createdAt),
]);

export const vehicles = sqliteTable('vehicles', {
  id: text('id').primaryKey(),
  plate: text('plate').notNull(),
  make: text('make').notNull(),
  model: text('model').notNull(),
  year: integer('year').notNull(),
  mileage: integer('mileage').notNull(),
  color: text('color').notNull().default('Belirtilmedi'),
  status: text('status').notNull().default('Yeni alındı'),
  minPrice: integer('min_price').notNull().default(0),
  generalNote: text('general_note').notNull().default(''),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
}, (table) => [uniqueIndex('idx_vehicles_plate').on(table.plate)]);

export const vehicleNotes = sqliteTable('vehicle_notes', {
  id: text('id').primaryKey(),
  vehicleId: text('vehicle_id').notNull().references(() => vehicles.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  author: text('author').notNull(),
  createdAt: text('created_at').notNull(),
}, (table) => [index('idx_vehicle_notes_vehicle_id').on(table.vehicleId)]);

export const issues = sqliteTable('issues', {
  id: text('id').primaryKey(),
  vehicleId: text('vehicle_id').notNull().references(() => vehicles.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  category: text('category').notNull(),
  severity: text('severity').notNull(),
  status: text('status').notNull().default('Açık'),
  note: text('note').notNull().default(''),
  author: text('author').notNull(),
  createdAt: text('created_at').notNull(),
}, (table) => [index('idx_issues_vehicle_id_status').on(table.vehicleId, table.status)]);

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  vehicleId: text('vehicle_id').notNull().references(() => vehicles.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  assignee: text('assignee').notNull().default('Atanmadı'),
  status: text('status').notNull().default('Bekliyor'),
  estimatedCost: integer('estimated_cost').notNull().default(0),
  note: text('note').notNull().default(''),
  author: text('author').notNull(),
  createdAt: text('created_at').notNull(),
}, (table) => [index('idx_tasks_vehicle_id_status').on(table.vehicleId, table.status)]);

export const expenses = sqliteTable('expenses', {
  id: text('id').primaryKey(),
  vehicleId: text('vehicle_id').notNull().references(() => vehicles.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  category: text('category').notNull(),
  amount: integer('amount').notNull(),
  occurredOn: text('occurred_on').notNull(),
  note: text('note').notNull().default(''),
  author: text('author').notNull(),
  createdAt: text('created_at').notNull(),
}, (table) => [index('idx_expenses_vehicle_id').on(table.vehicleId)]);
