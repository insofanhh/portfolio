import {
  adminProfile,
  readCurrentProfile,
  saveCurrentProfile,
  VersionNotFound,
} from '@/lib/current-profile';
import {
  jsonError,
  privateHeaders,
  readJson,
  requireOwner,
} from '@/lib/admin-http';
import { PROFILE_BODY_MAX_BYTES } from '@/lib/profile';
import { StorageConflict } from '@/lib/private-store';
import { validateProfile } from '@/lib/sharing';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() {
  const denied = await requireOwner();
  if (denied) return denied;
  try {
    return Response.json(adminProfile(await readCurrentProfile()), {
      headers: privateHeaders,
    });
  } catch {
    return jsonError(
      'Không thể đọc hồ sơ. Kiểm tra kho lưu trữ rồi thử lại.',
      503,
    );
  }
}
export async function PUT(request: Request) {
  const denied = await requireOwner(request);
  if (denied) return denied;
  let body: { profile?: unknown; revision?: unknown; restore?: unknown };
  try {
    body = (await readJson(
      request,
      PROFILE_BODY_MAX_BYTES + 1024,
    )) as typeof body;
    if (
      !body ||
      typeof body.revision !== 'string' ||
      body.revision.length > 100 ||
      (body.restore !== undefined &&
        (typeof body.restore !== 'string' ||
          !body.restore ||
          body.restore.length > 100))
    )
      throw new Error('Thiếu phiên bản hồ sơ.');
    if (body.restore === undefined)
      body.profile = validateProfile(body.profile);
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : 'Dữ liệu không hợp lệ.',
      400,
    );
  }
  try {
    const saved = await saveCurrentProfile(
      body.profile,
      body.revision as string,
      body.restore as string | undefined,
    );
    return Response.json(adminProfile(saved), { headers: privateHeaders });
  } catch (error) {
    if (error instanceof StorageConflict) return jsonError(error.message, 409);
    if (error instanceof VersionNotFound) return jsonError(error.message, 404);
    return jsonError(
      'Chưa lưu được hồ sơ. Thay đổi vẫn còn trên trang; hãy thử lại hoặc xuất bản sao JSON.',
      503,
    );
  }
}
