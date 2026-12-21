import { cookies } from 'next/headers';
import {
  authConfigured,
  consumeLoginAttempt,
  createSession,
  SESSION_COOKIE,
  SESSION_SECONDS,
  verifyPassword,
} from '@/lib/admin-auth';
import {
  jsonError,
  privateHeaders,
  readBody,
  readJson,
  sameOrigin,
} from '@/lib/admin-http';
import type { AdminLoginError } from '@/lib/admin-login-errors';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  const nativeForm =
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() ===
    'application/x-www-form-urlencoded';
  const fail = (message: string, status: number, code: AdminLoginError) =>
    nativeForm
      ? new Response(null, {
          status: 303,
          headers: { ...privateHeaders, Location: '/admin?login=' + code },
        })
      : jsonError(message, status);
  if (!sameOrigin(request))
    return fail('Yêu cầu không hợp lệ.', 403, 'request');
  if (!authConfigured())
    return fail(
      'Chưa thiết lập tài khoản quản trị. Xem hướng dẫn cấu hình /admin trong README.',
      503,
      'unavailable',
    );
  let password: string;
  try {
    let body: { password?: unknown };
    if (nativeForm) {
      const values = new URLSearchParams(await readBody(request, 4096));
      if (values.getAll('password').length !== 1) throw new Error();
      body = { password: values.get('password') };
    } else {
      body = (await readJson(request, 4096)) as { password?: unknown };
    }
    if (typeof body?.password !== 'string' || body.password.length > 1024)
      throw new Error();
    password = body.password;
  } catch {
    return fail('Mật khẩu không hợp lệ.', 400, 'request');
  }
  try {
    await consumeLoginAttempt();
  } catch (error) {
    if (error instanceof Error && error.message === 'RATE_LIMIT')
      return fail(
        'Đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.',
        429,
        'rate',
      );
    return fail(
      'Chưa truy cập được kho lưu trữ. Kiểm tra kết nối Private Blob hoặc PROFILE_STORAGE_DIR.',
      503,
      'unavailable',
    );
  }
  if (!(await verifyPassword(password)))
    return fail('Mật khẩu chưa đúng.', 401, 'invalid');
  (await cookies()).set(SESSION_COOKIE, await createSession(), {
    httpOnly: true,
    secure:
      new URL(request.headers.get('origin')!).protocol === 'https:' ||
      process.env.VERCEL === '1',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_SECONDS,
  });
  if (nativeForm)
    return new Response(null, {
      status: 303,
      headers: { ...privateHeaders, Location: '/admin' },
    });
  return Response.json({ ok: true }, { headers: privateHeaders });
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return jsonError('Yêu cầu không hợp lệ.', 403);
  (await cookies()).delete(SESSION_COOKIE);
  return Response.json({ ok: true }, { headers: privateHeaders });
}
