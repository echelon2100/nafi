import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const vehicles = sqliteTable('vehicles', {
  id: text('id').primaryKey(),
  plate: text('plate').notNull(),
  make: text('make').notNull(),
  model: text('model').notNull(),
  year: integer('year').notNull(),
  mileage: integer('mileage').notNull(),
  status: text('status').notNull().default('Yeni alındı'),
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
