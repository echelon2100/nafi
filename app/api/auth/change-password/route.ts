import { NextResponse } from 'next/server';
import { assertSameOrigin, getSessionUser, hashPassword, verifyPassword } from '@/app/auth';
import { getDatabase } from '@/db/database';

export async function POST(request: Request) {
  try { assertSameOrigin(request); } catch { return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 403 }); }
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 });
  const body = await request.json().catch(() => null) as { currentPassword?: string; newPassword?: string } | null;
  const currentPassword = String(body?.currentPassword || '');
  const newPassword = String(body?.newPassword || '');
  if (newPassword.length < 10 || newPassword.length > 128 || !/[A-ZÇĞİÖŞÜ]/.test(newPassword) || !/[a-zçğıöşü]/.test(newPassword) || !/\d/.test(newPassword)) {
    return NextResponse.json({ error: 'Yeni parola en az 10 karakter, büyük harf, küçük harf ve rakam içermeli.' }, { status: 400 });
  }
  if (currentPassword === newPassword) return NextResponse.json({ error: 'Yeni parola eski paroladan farklı olmalı.' }, { status: 400 });
  const db = getDatabase();
  const stored = await db.prepare('SELECT password_hash FROM users WHERE id = ?').bind(user.id).first<{ password_hash: string }>();
  if (!stored || !(await verifyPassword(currentPassword, stored.password_hash))) return NextResponse.json({ error: 'Mevcut parola hatalı.' }, { status: 401 });
  await db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').bind(await hashPassword(newPassword), user.id).run();
  return NextResponse.json({ ok: true });
}
