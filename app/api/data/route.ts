import { NextResponse } from 'next/server';
import { assertSameOrigin, getSessionUser, type SessionUser } from '@/app/auth';
import { ensureDatabase, getDatabase } from '@/db/database';

export const dynamic = 'force-dynamic';

type EntryKind = 'note' | 'issue' | 'task' | 'expense';

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 });
  if (user.mustChangePassword) return NextResponse.json({ error: 'Önce parolanızı değiştirin.' }, { status: 403 });
  await ensureDatabase();
  const db = getDatabase();
  const [vehicles, notes, issues, tasks, expenses] = await Promise.all([
    db.prepare('SELECT * FROM vehicles ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM vehicle_notes ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM issues ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM tasks ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM expenses ORDER BY occurred_on DESC, created_at DESC').all(),
  ]);
  return NextResponse.json({ vehicles: vehicles.results, notes: notes.results, issues: issues.results, tasks: tasks.results, expenses: expenses.results });
}

export async function POST(request: Request) {
  try { assertSameOrigin(request); } catch { return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 403 }); }
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 });
  if (user.mustChangePassword) return NextResponse.json({ error: 'Önce parolanızı değiştirin.' }, { status: 403 });
  await ensureDatabase();
  const db = getDatabase();
  const actor = user.displayName;
  let payload: Record<string, unknown>;
  try {
    payload = await request.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 });
  }

  try {
    const action = required(payload.action, 40);
    if (action === 'addVehicle') {
      const id = crypto.randomUUID();
      await db.prepare(`INSERT INTO vehicles
        (id, plate, make, model, year, mileage, color, status, min_price, general_note, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(
          id,
          required(payload.plate, 20).toLocaleUpperCase('tr-TR'),
          required(payload.make, 50),
          required(payload.model, 70),
          positiveInteger(payload.year, 1950, 2100),
          positiveInteger(payload.mileage, 0, 10_000_000),
          optional(payload.color, 30) || 'Belirtilmedi',
          optional(payload.status, 30) || 'Yeni alındı',
          money(payload.minPrice, false),
          optional(payload.generalNote, 1000),
          actor,
          new Date().toISOString()
        ).run();
      await logActivity(db, user, 'Araç eklendi', 'vehicle', id, id, required(payload.plate, 20).toLocaleUpperCase('tr-TR'));
      return NextResponse.json({ id }, { status: 201 });
    }

    if (action === 'addEntry') {
      const kind = required(payload.kind, 20) as EntryKind;
      const vehicleId = required(payload.vehicleId, 80);
      await assertVehicle(db, vehicleId);
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      if (kind === 'note') {
        await db.prepare('INSERT INTO vehicle_notes (id, vehicle_id, body, author, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, vehicleId, required(payload.body, 2000), actor, now).run();
      } else if (kind === 'issue') {
        await db.prepare(`INSERT INTO issues (id, vehicle_id, title, category, severity, status, note, author, created_at) VALUES (?, ?, ?, ?, ?, 'Açık', ?, ?, ?)`).bind(id, vehicleId, required(payload.title, 120), required(payload.category, 40), required(payload.severity, 20), optional(payload.note, 1000), actor, now).run();
      } else if (kind === 'task') {
        await db.prepare(`INSERT INTO tasks (id, vehicle_id, title, assignee, status, estimated_cost, note, author, created_at) VALUES (?, ?, ?, ?, 'Bekliyor', ?, ?, ?, ?)`).bind(id, vehicleId, required(payload.title, 120), optional(payload.assignee, 80) || 'Atanmadı', money(payload.estimatedCost), optional(payload.note, 1000), actor, now).run();
      } else if (kind === 'expense') {
        await db.prepare(`INSERT INTO expenses (id, vehicle_id, title, category, amount, occurred_on, note, author, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(id, vehicleId, required(payload.title, 120), required(payload.category, 40), money(payload.amount, true), required(payload.occurredOn, 10), optional(payload.note, 1000), actor, now).run();
      } else {
        throw new Error('Geçersiz kayıt türü.');
      }
      await logActivity(db, user, 'Kayıt eklendi', kind, id, vehicleId, kind === 'note' ? 'Araç notu' : required(payload.title, 120));
      return NextResponse.json({ id }, { status: 201 });
    }

    if (action === 'toggleEntry') {
      const kind = required(payload.kind, 20);
      const id = required(payload.id, 80);
      if (kind === 'issue') {
        await db.prepare("UPDATE issues SET status = CASE WHEN status = 'Giderildi' THEN 'Açık' ELSE 'Giderildi' END WHERE id = ?").bind(id).run();
      } else if (kind === 'task') {
        await db.prepare("UPDATE tasks SET status = CASE WHEN status = 'Tamamlandı' THEN 'Bekliyor' ELSE 'Tamamlandı' END WHERE id = ?").bind(id).run();
      } else {
        throw new Error('Bu kayıt güncellenemez.');
      }
      await logActivity(db, user, 'Durum değiştirildi', kind, id, optional(payload.vehicleId, 80), 'Tamamlanma durumu değiştirildi');
      return NextResponse.json({ ok: true });
    }

    if (action === 'updateVehicle') {
      const vehicleId = required(payload.vehicleId, 80);
      await db.prepare(`UPDATE vehicles SET
        plate = ?, make = ?, model = ?, year = ?, mileage = ?, color = ?, status = ?, min_price = ?, general_note = ?
        WHERE id = ?`)
        .bind(
          required(payload.plate, 20).toLocaleUpperCase('tr-TR'),
          required(payload.make, 50),
          required(payload.model, 70),
          positiveInteger(payload.year, 1950, 2100),
          positiveInteger(payload.mileage, 0, 10_000_000),
          optional(payload.color, 30) || 'Belirtilmedi',
          optional(payload.status, 30) || 'Yeni alındı',
          money(payload.minPrice, false),
          optional(payload.generalNote, 1000),
          vehicleId
        ).run();
      await logActivity(db, user, 'Araç güncellendi', 'vehicle', vehicleId, vehicleId, required(payload.plate, 20).toLocaleUpperCase('tr-TR'));
      return NextResponse.json({ ok: true });
    }

    if (action === 'updateVehicleStatus') {
      const vehicleId = required(payload.vehicleId, 80);
      const status = required(payload.status, 30);
      await db.prepare('UPDATE vehicles SET status = ? WHERE id = ?').bind(status, vehicleId).run();
      await logActivity(db, user, 'Araç durumu değiştirildi', 'vehicle', vehicleId, vehicleId, status);
      return NextResponse.json({ ok: true });
    }

    if (action === 'deleteVehicle') {
      const vehicleId = required(payload.vehicleId, 80);
      await db.batch([
        db.prepare('DELETE FROM vehicle_notes WHERE vehicle_id = ?').bind(vehicleId),
        db.prepare('DELETE FROM issues WHERE vehicle_id = ?').bind(vehicleId),
        db.prepare('DELETE FROM tasks WHERE vehicle_id = ?').bind(vehicleId),
        db.prepare('DELETE FROM expenses WHERE vehicle_id = ?').bind(vehicleId),
        db.prepare('DELETE FROM vehicles WHERE id = ?').bind(vehicleId),
      ]);
      await logActivity(db, user, 'Araç silindi', 'vehicle', vehicleId, vehicleId, 'Araç ve bağlı kayıtları silindi');
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: 'Bilinmeyen işlem.' }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'İşlem tamamlanamadı.';
    const conflict = message.toLowerCase().includes('unique');
    return NextResponse.json({ error: conflict ? 'Bu plaka zaten kayıtlı.' : message }, { status: conflict ? 409 : 400 });
  }
}

async function assertVehicle(db: D1Database, id: string) {
  const row = await db.prepare('SELECT id FROM vehicles WHERE id = ?').bind(id).first();
  if (!row) throw new Error('Araç bulunamadı.');
}

async function logActivity(db: D1Database, user: SessionUser, action: string, entityType: string, entityId: string, vehicleId: string, detail: string) {
  await db.prepare('INSERT INTO activity_logs (id, user_id, user_name, action, entity_type, entity_id, vehicle_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), user.id, user.displayName, action, entityType, entityId, vehicleId, detail.slice(0, 300), new Date().toISOString()).run();
}

function required(value: unknown, max: number) {
  const result = String(value ?? '').trim();
  if (!result) throw new Error('Zorunlu alanları doldurun.');
  return result.slice(0, max);
}

function optional(value: unknown, max: number) {
  return String(value ?? '').trim().slice(0, max);
}

function positiveInteger(value: unknown, min: number, max: number) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) throw new Error('Sayısal alanları kontrol edin.');
  return number;
}

function money(value: unknown, requiredValue = false) {
  const number = Math.round(Number(value || 0));
  if (!Number.isFinite(number) || number < 0 || (requiredValue && number <= 0)) throw new Error('Tutarı kontrol edin.');
  return number;
}
