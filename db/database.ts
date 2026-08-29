let initialization: Promise<void> | null = null;
let cachedDb: any = null;

export function getDatabase(): any {
  if (cachedDb) return cachedDb;

  // 1. Try Turso / LibSQL Cloud Persistent Database (if TURSO_DATABASE_URL or DATABASE_URL is set)
  const tursoUrl = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL;
  if (tursoUrl && tursoUrl.startsWith('libsql:')) {
    try {
      cachedDb = createTursoClientDb(tursoUrl, process.env.TURSO_AUTH_TOKEN);
      return cachedDb;
    } catch {
      // Fallback
    }
  }

  // 2. Try Cloudflare Workers D1 environment
  try {
    const dynamicRequire = eval('require');
    const cf = dynamicRequire('cloudflare:workers');
    if (cf?.env?.DB) {
      cachedDb = cf.env.DB;
      return cachedDb;
    }
  } catch {
    // Not running inside Cloudflare Workers
  }

  // 3. Standard Node.js / Vercel SQLite Driver
  cachedDb = createLocalSqliteDb();
  return cachedDb;
}

export async function ensureDatabase() {
  if (!initialization) initialization = initialize(getDatabase());
  return initialization;
}

function createTursoClientDb(url: string, authToken?: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createClient } = require('@libsql/client');
  const client = createClient({ url, authToken });

  const createStatement = (sql: string) => {
    let params: any[] = [];
    const handle = {
      bind(...args: any[]) {
        params = args;
        return handle;
      },
      async all<T = any>() {
        const res = await client.execute({ sql, args: params });
        return { results: res.rows as T[], success: true };
      },
      async first<T = any>() {
        const res = await client.execute({ sql, args: params });
        return (res.rows[0] as T) ?? null;
      },
      async run() {
        const res = await client.execute({ sql, args: params });
        return { success: true, meta: res };
      }
    };
    return handle;
  };

  return {
    prepare(sql: string) {
      return createStatement(sql);
    },
    async batch(statements: any[]) {
      for (const stmt of statements) {
        await stmt.run();
      }
      return [];
    }
  };
}

function createLocalSqliteDb() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Database = require('better-sqlite3');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path');
  const isVercel = Boolean(process.env.VERCEL || process.env.NEXT_RUNTIME);
  const dbPath = process.env.SQLITE_DB_PATH || (isVercel ? '/tmp/nafi_database.sqlite' : path.join(process.cwd(), 'nafi_database.sqlite'));
  const sqlite = new Database(dbPath);
  try { sqlite.pragma('journal_mode = WAL'); } catch { sqlite.pragma('journal_mode = DELETE'); }

  const createStatement = (sql: string) => {
    let params: any[] = [];
    const handle = {
      bind(...args: any[]) {
        params = args;
        return handle;
      },
      async all<T = any>() {
        const stmt = sqlite.prepare(sql);
        const results = stmt.all(...params) as T[];
        return { results, success: true };
      },
      async first<T = any>() {
        const stmt = sqlite.prepare(sql);
        const row = stmt.get(...params) as T | undefined;
        return row ?? null;
      },
      async run() {
        const stmt = sqlite.prepare(sql);
        const info = stmt.run(...params);
        return { success: true, meta: info };
      }
    };
    return handle;
  };

  return {
    prepare(sql: string) {
      return createStatement(sql);
    },
    async batch(statements: any[]) {
      const transaction = sqlite.transaction(() => {
        for (const stmt of statements) {
          stmt.run();
        }
      });
      transaction();
      return [];
    }
  };
}

async function initialize(db: any) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL DEFAULT '',
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS login_attempts (
      key TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      window_started_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      vehicle_id TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      plate TEXT NOT NULL UNIQUE,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      year INTEGER NOT NULL,
      mileage INTEGER NOT NULL,
      color TEXT NOT NULL DEFAULT 'Belirtilmedi',
      status TEXT NOT NULL DEFAULT 'Yeni alındı',
      min_price INTEGER NOT NULL DEFAULT 0,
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
    db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username)'),
    db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_activity_logs_vehicle_id ON activity_logs(vehicle_id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at)'),
  ]);
  await db.prepare("ALTER TABLE vehicles ADD COLUMN color TEXT NOT NULL DEFAULT 'Belirtilmedi'").run().catch(() => undefined);
  await db.prepare("ALTER TABLE vehicles ADD COLUMN min_price INTEGER NOT NULL DEFAULT 0").run().catch(() => undefined);
  const userCount = await db.prepare('SELECT COUNT(*) AS count FROM users').first<{ count: number }>();
  if (!userCount?.count) {
    const createdAt = new Date().toISOString();
    await db.batch([
      db.prepare('INSERT INTO users (id, username, email, display_name, password_hash, must_change_password, active, created_at) VALUES (?, ?, ?, ?, ?, 0, 1, ?)')
        .bind('user_furkan', 'furkan', 'furkanozcl112@gmail.com', 'Furkan', 'pbkdf2_sha256$100000$uSptmnsgZfojI5KVCHSncg$_iFFZxYxufeCKyCCLe7eYHkldzKK8-M-fFuqBbr5_Ao', createdAt),
      db.prepare('INSERT INTO users (id, username, email, display_name, password_hash, must_change_password, active, created_at) VALUES (?, ?, ?, ?, ?, 0, 1, ?)')
        .bind('user_sertug', 'sertuğ', 'sertugdincer@hotmail.com', 'Sertuğ Dinçer', 'pbkdf2_sha256$100000$YkhC4wuO-u4aOL-ukz0piw$_T2OkJ2eINLyqO-8Bu1UMdKM8qWMsc_VC8yE5pQAfS0', createdAt),
      db.prepare('INSERT INTO users (id, username, email, display_name, password_hash, must_change_password, active, created_at) VALUES (?, ?, ?, ?, ?, 0, 1, ?)')
        .bind('user_gekuscu', 'gökhan', 'gekuscu@hotmail.com', 'Gökhan', 'pbkdf2_sha256$100000$4xpkNdEFdqNOYuWvHVKW8g$_-aRhfduOf3YtfnN5NEh06m9pV7kT856PPtAZH9sJQc', createdAt),
      db.prepare('INSERT INTO users (id, username, email, display_name, password_hash, must_change_password, active, created_at) VALUES (?, ?, ?, ?, ?, 0, 1, ?)')
        .bind('user_nafi4', 'taner', '', 'Taner', 'pbkdf2_sha256$100000$DwDvsyuDyDmJ6swTquJYTg$NReyrLa6uE9eeDNoEaALt9znxIA7Q7nS1JEzeP3IVCA', createdAt),
    ]);
  }
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(Math.floor(Date.now() / 1000)).run().catch(() => undefined);
}
