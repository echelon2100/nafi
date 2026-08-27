import { NextResponse } from 'next/server';
import { getSessionUser } from '@/app/auth';

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 });
  return NextResponse.json({ user });
}
