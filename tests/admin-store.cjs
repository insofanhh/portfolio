/* oxlint-disable typescript/no-require-imports, typescript/no-implied-eval -- CommonJS test harness, matching the existing test suite. */
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  ts = require('typescript'),
  { spawnSync } = require('node:child_process');
function load(file, overrides = {}) {
  const m = { exports: {} };
  new Function(
    'require',
    'module',
    'exports',
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
  )(
    (name) =>
      name === 'server-only'
        ? {}
        : Object.hasOwn(overrides, name)
          ? overrides[name]
          : require(name),
    m,
    m.exports,
  );
  return m.exports;
}
const profile = load('lib/profile.ts'),
  sharing = load('lib/sharing.ts', { './profile': profile });
function setup(overrides = {}) {
  const disk = load('lib/private-store.ts', overrides);
  return {
    disk,
    store: load('lib/current-profile.ts', {
      './profile': profile,
      './sharing': sharing,
      './private-store': disk,
    }),
  };
}
(async () => {
  const env = { ...process.env };
  delete process.env.BLOB_STORE_ID;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.VERCEL;
  process.env.NODE_ENV = 'production';
  const root = path.resolve('.data');
  fs.mkdirSync(root, { recursive: true });
  if (process.argv[2] === 'read') {
    const { store } = setup();
    assert.equal(
      (await store.readCurrentProfile()).profile.name,
      'Durable owner',
    );
    return;
  }
  const dir = fs.mkdtempSync(path.join(root, 'admin-store-'));
  process.env.PROFILE_STORAGE_DIR = dir;
  try {
    const { store, disk } = setup();
    const initial = await store.readCurrentProfile();
    assert.equal(initial.revision, 'initial');
    const p = {
      ...structuredClone(profile.initial),
      name: 'Durable owner',
      biographyVisible: false,
      biography: {
        ...profile.emptyBiography(),
        health: 'PRIVATE_HEALTH_MARKER',
        phone: '0900000001',
        en: { health: 'PRIVATE_EN_HEALTH' },
      },
    };
    const first = await store.saveCurrentProfile(p, 'initial');
    assert.equal(first.history.length, 1);
    assert.equal(first.profile.biography.health, 'PRIVATE_HEALTH_MARKER');
    const publicProfile = await store.readPublicProfile();
    assert.equal(publicProfile.biography, undefined);
    assert.ok(!JSON.stringify(publicProfile).includes('PRIVATE_'));
    assert.equal(store.adminProfile(first).history[0].profile, undefined);
    await assert.rejects(
      store.saveCurrentProfile(p, 'initial'),
      disk.StorageConflict,
    );
    const race = await Promise.allSettled([
      store.saveCurrentProfile({ ...p, intro: 'A' }, first.revision),
      store.saveCurrentProfile({ ...p, intro: 'B' }, first.revision),
    ]);
    assert.equal(race.filter((x) => x.status === 'fulfilled').length, 1);
    assert.ok(
      race.find((x) => x.status === 'rejected').reason instanceof
        disk.StorageConflict,
      String(race.find((x) => x.status === 'rejected')?.reason?.stack),
    );
    let current = await store.readCurrentProfile();
    for (let i = 0; i < 7; i++)
      current = await store.saveCurrentProfile(
        { ...p, intro: 'Change ' + i },
        current.revision,
      );
    assert.equal(current.history.length, 5);
    assert.equal(current.history[0].profile.intro, 'Change 5');
    const restored = await store.saveCurrentProfile(
      null,
      current.revision,
      current.history[2].revision,
    );
    assert.equal(restored.profile.intro, 'Change 3');
    assert.notEqual(restored.revision, current.history[2].revision);
    assert.equal(restored.history[0].profile.intro, 'Change 6');
    const before = JSON.stringify(await store.readCurrentProfile());
    await assert.rejects(
      store.saveCurrentProfile({ ...p, email: 'bad' }, restored.revision),
    );
    assert.equal(JSON.stringify(await store.readCurrentProfile()), before);
    const restarted = spawnSync(process.execPath, [__filename, 'read'], {
      env: process.env,
      encoding: 'utf8',
    });
    assert.equal(restarted.status, 0, restarted.stderr);
    delete process.env.PROFILE_STORAGE_DIR;
    assert.deepEqual(
      await store.readPublicProfile(),
      sharing.profileForSharing(profile.initial),
    );
    await assert.rejects(store.readCurrentProfile(), disk.StorageUnavailable);
    process.env.VERCEL = '1';
    process.env.PROFILE_STORAGE_DIR = dir;
    await assert.rejects(store.readCurrentProfile(), disk.StorageUnavailable);
    const records = new Map(),
      operations = [];
    let sequence = 0,
      fail = false;
    class Precondition extends Error {}
    class ProviderError extends Error {}
    class NotFound extends ProviderError {}
    const blob = {
      BlobError: ProviderError,
      BlobNotFoundError: NotFound,
      BlobPreconditionFailedError: Precondition,
      async head(key) {
        if (fail) throw new Error('offline');
        const row = records.get(key);
        if (!row) throw new NotFound();
        return { etag: row.etag };
      },
      async get(key, options) {
        operations.push({ method: 'get', key, options });
        if (fail) throw new Error('offline');
        const row = records.get(key);
        return row
          ? {
              statusCode: 200,
              stream: new Response(row.text).body,
              blob: { etag: row.etag },
            }
          : null;
      },
      async put(key, text, options) {
        operations.push({ method: 'put', key, options });
        if (fail) throw new Error('offline');
        const row = records.get(key);
        if (options.ifMatch && options.ifMatch !== row?.etag)
          throw new Precondition();
        if (!options.ifMatch && row)
          throw new ProviderError('This blob already exists');
        records.set(key, { text, etag: String(++sequence) });
      },
    };
    process.env.BLOB_STORE_ID = 'unit-test';
    const remote = setup({
      '@vercel/blob': blob,
      'node:fs/promises': new Proxy(
        {},
        {
          get() {
            return () => {
              throw new Error('No disk fallback allowed');
            };
          },
        },
      ),
    });
    const b1 = await remote.store.saveCurrentProfile(p, 'initial');
    const instance2 = setup({ '@vercel/blob': blob });
    assert.deepEqual(await instance2.store.readCurrentProfile(), b1);
    const br = await Promise.allSettled([
      remote.store.saveCurrentProfile({ ...p, intro: 'one' }, b1.revision),
      instance2.store.saveCurrentProfile({ ...p, intro: 'two' }, b1.revision),
    ]);
    assert.equal(br.filter((x) => x.status === 'fulfilled').length, 1);
    assert.ok(
      br.find((x) => x.status === 'rejected').reason instanceof
        remote.disk.StorageConflict ||
        br.find((x) => x.status === 'rejected').reason instanceof
          instance2.disk.StorageConflict,
    );
    const createRemote = setup({ '@vercel/blob': blob });
    records.clear();
    const cr = await Promise.allSettled([
      createRemote.store.saveCurrentProfile(p, 'initial'),
      createRemote.store.saveCurrentProfile(p, 'initial'),
    ]);
    assert.equal(cr.filter((x) => x.status === 'fulfilled').length, 1);
    assert.ok(
      operations
        .filter((x) => x.method === 'get')
        .every(
          (x) => x.options.access === 'private' && x.options.useCache === false,
        ),
    );
    assert.ok(
      operations
        .filter((x) => x.method === 'put')
        .every((x) => x.options.access === 'private'),
    );
    assert.ok(operations.some((x) => x.method === 'put' && x.options.ifMatch));
    fail = true;
    await assert.rejects(remote.store.readPublicProfile(), /offline/);
    fail = false;
    console.log(
      'Admin store passed: durable restart, local/Blob concurrency, private origin reads, missing configuration, validation, hidden data, 5-version history and restore.',
    );
  } finally {
    process.env = env;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
