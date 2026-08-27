import { env } from 'cloudflare:workers';

let initialization: Promise<void> | null = null;

export function getDatabase(): D1Database {
  return env.DB as D1Database;
}

export async function ensureDatabase() {
  if (!initialization) initialization = initialize(getDatabase());
  return initialization;
}

async function initialize(db: D1Database) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      plate TEXT NOT NULL UNIQUE,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      year INTEGER NOT NULL,
      mileage INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Yeni alındı',
      general_note TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS vehicle_notes (
      id TEXT PRIMARY KEY,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      author TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Açık',
      note TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      assignee TEXT NOT NULL DEFAULT 'Atanmadı',
      status TEXT NOT NULL DEFAULT 'Bekliyor',
      estimated_cost INTEGER NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      amount INTEGER NOT NULL,
      occurred_on TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_vehicles_plate ON vehicles(plate)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_vehicle_notes_vehicle_id ON vehicle_notes(vehicle_id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_issues_vehicle_id_status ON issues(vehicle_id, status)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_tasks_vehicle_id_status ON tasks(vehicle_id, status)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_expenses_vehicle_id ON expenses(vehicle_id)'),
  ]);
  await db.prepare('PRAGMA optimize').run();
}
