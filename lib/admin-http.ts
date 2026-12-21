import 'server-only';
import { isOwner } from './admin-auth';

export const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};
export function jsonError(error: string, status: number) {
  return Response.json({ error }, { status, headers: privateHeaders });
}
export function sameOrigin(request: Request) {
  try {
    const origin = new URL(request.headers.get('origin') || '');
    return (
      ['http:', 'https:'].includes(origin.protocol) &&
      origin.host ===
        (request.headers.get('host') || new URL(request.url).host) &&
      request.headers.get('sec-fetch-site') !== 'cross-site'
    );
  } catch {
    return false;
  }
}
export async function requireOwner(request?: Request) {
  if (request && !sameOrigin(request))
    return jsonError('Yêu cầu không hợp lệ.', 403);
  if (!(await isOwner()))
    return jsonError(
      'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại; thay đổi đang nhập vẫn được giữ trên trang này.',
      401,
    );
  return null;
}
export async function readBody(
  request: Request,
  maxBytes: number,
): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Thiếu dữ liệu.');
  let length = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      throw new Error('Dữ liệu quá lớn.');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}
export async function readJson(
  request: Request,
  maxBytes: number,
): Promise<unknown> {
  if (!request.headers.get('content-type')?.includes('application/json'))
    throw new Error('Yêu cầu phải là JSON.');
  return JSON.parse(await readBody(request, maxBytes));
}
