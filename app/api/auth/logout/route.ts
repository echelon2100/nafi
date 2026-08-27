import { NextResponse } from 'next/server';
import { assertSameOrigin, clearSessionCookie, revokeSession } from '@/app/auth';

export async function POST(request: Request) {
  try { assertSameOrigin(request); } catch { return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 403 }); }
  await revokeSession(request);
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response, request);
  return response;
}
