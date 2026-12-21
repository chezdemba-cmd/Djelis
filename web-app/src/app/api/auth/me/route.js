import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get('accessToken');
  
  if (token?.value) {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    try {
      const response = await fetch(`${backendUrl}/api/v1/profiles`, {
        headers: { Authorization: `Bearer ${token.value}` },
        cache: 'no-store',
      });
      if (response.ok) {
        // Nest a validé le JWT. Le rôle ne sert qu'à afficher la navigation.
        const payload = Buffer.from(token.value.split('.')[1], 'base64url');
        const { role } = JSON.parse(payload.toString('utf8'));
        return NextResponse.json(
          { authenticated: true, role },
          { headers: { 'Cache-Control': 'private, no-store' } }
        );
      }
      if (response.status !== 401) {
        return NextResponse.json({ authenticated: false }, { status: 503 });
      }
    } catch {
      return NextResponse.json({ authenticated: false }, { status: 503 });
    }
  }
  
  return NextResponse.json({ authenticated: false }, { status: 401 });
}
