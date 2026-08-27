import { NextResponse } from 'next/server';
import { assertSameOrigin, clientKey, createSession, setSessionCookie, verifyPassword } from '@/app/auth';
import { ensureDatabase, getDatabase } from '@/db/database';

const WINDOW_SECONDS = 15 * 60;
const MAX_ATTEMPTS = 5;

export async function POST(request: Request) {
  try { assertSameOrigin(request); } catch { return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 403 }); }
  await ensureDatabase();
  const db = getDatabase();
  const body = await request.json().catch(() => null) as { username?: string; password?: string } | null;
  const username = String(body?.username || '').trim().toLocaleLowerCase('tr-TR').slice(0, 80);
  const password = String(body?.password || '');
  if (!username || !password) return NextResponse.json({ error: 'Kullanıcı adı ve parola gerekli.' }, { status: 400 });

  const key = clientKey(request, username);
  const now = Math.floor(Date.now() / 1000);
  const attempt = await db.prepare('SELECT attempts, window_started_at FROM login_attempts WHERE key = ?').bind(key).first<{ attempts: number; window_started_at: number }>();
  if (attempt && now - attempt.window_started_at < WINDOW_SECONDS && attempt.attempts >= MAX_ATTEMPTS) {
    return NextResponse.json({ error: 'Çok fazla deneme yapıldı. 15 dakika sonra tekrar deneyin.' }, { status: 429 });
  }
  if (attempt && now - attempt.window_started_at >= WINDOW_SECONDS) await db.prepare('DELETE FROM login_attempts WHERE key = ?').bind(key).run();

  const user = await db.prepare('SELECT id, username, email, display_name, password_hash, must_change_password FROM users WHERE username = ? AND active = 1')
    .bind(username).first<{ id: string; username: string; email: string; display_name: string; password_hash: string; must_change_password: number }>();
  const valid = user ? await verifyPassword(password, user.password_hash) : false;
  if (!valid || !user) {
    await db.prepare(`INSERT INTO login_attempts (key, attempts, window_started_at) VALUES (?, 1, ?)
      ON CONFLICT(key) DO UPDATE SET attempts = CASE WHEN ? - window_started_at >= ? THEN 1 ELSE attempts + 1 END,
      window_started_at = CASE WHEN ? - window_started_at >= ? THEN ? ELSE window_started_at END`)
      .bind(key, now, now, WINDOW_SECONDS, now, WINDOW_SECONDS, now).run();
    return NextResponse.json({ error: 'Kullanıcı adı veya parola hatalı.' }, { status: 401 });
  }

  await db.prepare('DELETE FROM login_attempts WHERE key = ?').bind(key).run();
  const token = await createSession(user.id);
  const response = NextResponse.json({ user: { id: user.id, username: user.username, email: user.email, displayName: user.display_name, mustChangePassword: Boolean(user.must_change_password) } });
  setSessionCookie(response, token, request);
  return response;
}
