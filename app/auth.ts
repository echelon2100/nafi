import { ensureDatabase, getDatabase } from '@/db/database';

export const SESSION_COOKIE = 'nafi_session';
const SESSION_SECONDS = 60 * 60 * 24 * 30;

export type SessionUser = {
  id: string;
  username: string;
  email: string;
  displayName: string;
  mustChangePassword: boolean;
};

export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  await ensureDatabase();
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await getDatabase().prepare(`SELECT
      users.id, users.username, users.email, users.display_name, users.must_change_password
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.active = 1`)
    .bind(tokenHash, nowSeconds())
    .first<{ id: string; username: string; email: string; display_name: string; must_change_password: number }>();
  if (!row) return null;
  return { id: row.id, username: row.username, email: row.email, displayName: row.display_name, mustChangePassword: Boolean(row.must_change_password) };
}

export async function createSession(userId: string) {
  await ensureDatabase();
  const token = randomToken(32);
  await getDatabase().prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), userId, await sha256(token), nowSeconds() + SESSION_SECONDS, nowSeconds()).run();
  return token;
}

export async function revokeSession(request: Request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return;
  await ensureDatabase();
  await getDatabase().prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
}

export function setSessionCookie(response: Response, token: string, request: Request) {
  const secure = new URL(request.url).hostname !== 'localhost';
  response.headers.append('Set-Cookie', `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SECONDS}${secure ? '; Secure' : ''}`);
}

export function clearSessionCookie(response: Response, request: Request) {
  const secure = new URL(request.url).hostname !== 'localhost';
  response.headers.append('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`);
}

export async function verifyPassword(password: string, stored: string) {
  const [algorithm, iterationsText, saltText, expectedText] = stored.split('$');
  if (algorithm !== 'pbkdf2_sha256') return false;
  const iterations = Number(iterationsText);
  if (!Number.isInteger(iterations) || iterations < 100_000) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const actual = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64Url(saltText), iterations }, key, 256));
  return constantTimeEqual(actual, fromBase64Url(expectedText));
}

export async function hashPassword(password: string) {
  const iterations = 100_000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const hash = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
  return `pbkdf2_sha256$${iterations}$${toBase64Url(salt)}$${toBase64Url(hash)}`;
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return;
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || new URL(request.url).host;
  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) throw new Error('Geçersiz istek kaynağı.');
  } catch (error) {
    if (error instanceof Error && error.message === 'Geçersiz istek kaynağı.') throw error;
  }
}

export function clientKey(request: Request, username: string) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || 'unknown';
  return `${username.toLocaleLowerCase('tr-TR')}|${ip}`.slice(0, 180);
}

function readCookie(request: Request, name: string) {
  const cookies = request.headers.get('cookie') || '';
  for (const part of cookies.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return null;
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return toBase64Url(new Uint8Array(digest));
}

function randomToken(bytes: number) { return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes))); }
function nowSeconds() { return Math.floor(Date.now() / 1000); }
function toBase64Url(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, ''); }
function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}
function constantTimeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index];
  return difference === 0;
}
