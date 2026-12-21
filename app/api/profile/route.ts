import { readPublicProfile } from '@/lib/current-profile';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
export async function GET() {
  try {
    return Response.json({ profile: await readPublicProfile() }, { headers });
  } catch {
    return Response.json(
      { error: 'Không thể tải hồ sơ. Vui lòng thử lại.' },
      { status: 503, headers },
    );
  }
}
