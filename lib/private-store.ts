import 'server-only';
import {
  get,
  head,
  put,
  BlobError,
  BlobNotFoundError,
  BlobPreconditionFailedError,
} from '@vercel/blob';
import {
  mkdir,
  readFile,
  writeFile,
  rename,
  unlink,
  stat,
  open,
} from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

export class StorageConflict extends Error {}
export class StorageUnavailable extends Error {}
const blobEnabled = () =>
  Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
export const profileStorageConfigured = () =>
  blobEnabled() ||
  Boolean(process.env.PROFILE_STORAGE_DIR) ||
  (process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1');
function directory() {
  if (process.env.VERCEL === '1' || !profileStorageConfigured())
    throw new StorageUnavailable(
      'Chưa kết nối kho Private Vercel Blob hoặc ổ đĩa lưu hồ sơ.',
    );
  return resolve(
    process.env.PROFILE_STORAGE_DIR || join(process.cwd(), '.data', 'profile'),
  );
}
// Keys are application constants, never user-supplied paths.
async function read(key: string): Promise<{ value: unknown; etag?: string }> {
  if (blobEnabled()) {
    const result = await get(`portfolio-admin/v1/${key}.json`, {
      access: 'private',
      useCache: false,
    });
    if (!result) return { value: null };
    if (result.statusCode !== 200)
      throw new StorageUnavailable('Không đọc được dữ liệu mới nhất.');
    return {
      value: await new Response(result.stream).json(),
      etag: result.blob.etag,
    };
  }
  try {
    return {
      value: JSON.parse(
        await readFile(join(directory(), `${key}.json`), 'utf8'),
      ),
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      return { value: null };
    throw error;
  }
}

async function readForBlobUpdate(
  key: string,
): Promise<{ value: unknown; etag?: string }> {
  const pathname = `portfolio-admin/v1/${key}.json`;
  const metadata = async () => {
    try {
      const result = await head(pathname);
      // A conditional update needs the storage object's strong ETag, rather
      // than a possibly weak/missing HTTP tag from the download response.
      if (!result.etag?.trim() || /^W\//i.test(result.etag.trim()))
        throw new StorageUnavailable(
          'Kho lưu trữ chưa cung cấp mã phiên bản hợp lệ. Hãy thử lại sau.',
        );
      return result;
    } catch (error) {
      if (error instanceof BlobNotFoundError) return null;
      throw error;
    }
  };
  for (let attempt = 0; attempt < 3; attempt++) {
    const before = await metadata();
    const current = await read(key);
    const after = await metadata();
    if (!before && !after && current.value === null) return { value: null };
    if (
      before &&
      after &&
      before.etag === after.etag &&
      current.value !== null
    ) {
      if (current.etag !== after.etag)
        console.info('Blob update uses storage metadata', {
          key,
          downloadEtagPresent: Boolean(current.etag),
          downloadEtagWeak: /^W\//i.test(current.etag || ''),
        });
      return { value: current.value, etag: after.etag };
    }
  }
  throw new StorageConflict(
    'Dữ liệu đang được cập nhật ở phiên khác. Hãy tải lại dữ liệu trước khi lưu.',
  );
}
export async function readPrivateJson(key: string) {
  return (await read(key)).value;
}

export async function updatePrivateJson<T>(
  key: string,
  update: (current: unknown) => T,
): Promise<T> {
  if (blobEnabled()) {
    const current = await readForBlobUpdate(key);
    const next = update(current.value);
    try {
      await put(`portfolio-admin/v1/${key}.json`, JSON.stringify(next), {
        access: 'private',
        addRandomSuffix: false,
        contentType: 'application/json',
        cacheControlMaxAge: 60,
        ...(current.etag
          ? { allowOverwrite: true, ifMatch: current.etag }
          : { allowOverwrite: false }),
      });
    } catch (error) {
      if (
        error instanceof BlobPreconditionFailedError ||
        (!current.etag &&
          error instanceof BlobError &&
          /\balready exists\b/i.test(error.message))
      )
        throw new StorageConflict(
          'Dữ liệu đã thay đổi ở phiên khác. Hãy tải lại dữ liệu trước khi lưu.',
          { cause: error },
        );
      throw error;
    }
    return next;
  }
  const root = directory();
  await mkdir(root, { recursive: true });
  const lockPath = join(root, `${key}.lock`);
  let lock;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      lock = await open(lockPath, 'wx', 0o600);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      // Recover a lock left by a terminated local process; writes take milliseconds.
      const info = await stat(lockPath).catch(() => null);
      if (info && Date.now() - info.mtimeMs > 60000)
        await unlink(lockPath).catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
  }
  if (!lock) throw new StorageConflict('Đang có phiên lưu khác. Hãy thử lại.');
  const temporary = join(root, `.${randomUUID()}.tmp`);
  try {
    const next = update((await read(key)).value);
    await writeFile(temporary, JSON.stringify(next), {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600,
    });
    await rename(temporary, join(root, `${key}.json`));
    return next;
  } finally {
    await unlink(temporary).catch(() => {});
    await lock.close();
    await unlink(lockPath).catch(() => {});
  }
}
