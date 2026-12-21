import 'server-only';
import { randomUUID } from 'node:crypto';
import { initial, type Profile } from './profile';
import { validateProfile, profileForSharing } from './sharing';
import {
  readPrivateJson,
  updatePrivateJson,
  profileStorageConfigured,
  StorageConflict,
} from './private-store';

export type ProfileVersion = {
  profile: Profile;
  revision: string;
  updatedAt: string | null;
};
type Record = ProfileVersion & { history: ProfileVersion[] };
export class VersionNotFound extends Error {}
function parse(value: unknown): Record {
  if (value === null)
    return {
      profile: validateProfile(initial),
      revision: 'initial',
      updatedAt: null,
      history: [],
    };
  const x = value as Record;
  if (
    !x ||
    typeof x.revision !== 'string' ||
    typeof x.updatedAt !== 'string' ||
    !Array.isArray(x.history)
  )
    throw new Error('Dữ liệu lưu trữ không hợp lệ.');
  return {
    ...x,
    profile: validateProfile(x.profile),
    history: x.history.map((item) => ({
      ...item,
      profile: validateProfile(item.profile),
    })),
  };
}
export async function readCurrentProfile() {
  return parse(await readPrivateJson('current-profile'));
}
export async function readPublicProfile() {
  // An unconfigured deployment continues displaying the bundled defaults, never a local browser draft.
  const current = profileStorageConfigured()
    ? await readCurrentProfile()
    : { profile: initial };
  return profileForSharing(current.profile);
}
export function adminProfile(record: Record) {
  return {
    profile: record.profile,
    revision: record.revision,
    updatedAt: record.updatedAt,
    history: record.history.map(({ revision, updatedAt }) => ({
      revision,
      updatedAt,
    })),
  };
}
export async function saveCurrentProfile(
  input: unknown,
  expected: string,
  restore?: string,
) {
  const profile = restore ? null : validateProfile(input);
  return updatePrivateJson('current-profile', (raw) => {
    const current = parse(raw);
    if (current.revision !== expected)
      throw new StorageConflict(
        'Hồ sơ đã được lưu ở phiên khác. Xuất bản sao các thay đổi của bạn, rồi tải lại dữ liệu.',
      );
    const previous = restore
      ? current.history.find((item) => item.revision === restore)
      : null;
    if (restore && !previous)
      throw new VersionNotFound('Không còn bản lưu này.');
    return {
      profile: validateProfile(previous?.profile ?? profile),
      revision: randomUUID(),
      updatedAt: new Date().toISOString(),
      history: [
        {
          profile: current.profile,
          revision: current.revision,
          updatedAt: current.updatedAt,
        },
        ...current.history,
      ].slice(0, 5),
    };
  });
}
