/* oxlint-disable typescript/no-require-imports, typescript/no-implied-eval -- Isolated Blob adapter regression tests. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
class ProviderError extends Error {}
class Precondition extends ProviderError {}
class NotFound extends ProviderError {}
class AccessError extends ProviderError {}
function fixture() {
  const records = new Map(),
    writes = [],
    reads = [];
  let sequence = 0;
  const control = {
    transport: 'weak',
    metadata: 'normal',
    getHook: null,
    putError: null,
  };
  const seed = (key, value) =>
    records.set(key, {
      value: structuredClone(value),
      etag: `"storage-${++sequence}"`,
    });
  const blob = {
    BlobError: ProviderError,
    BlobNotFoundError: NotFound,
    BlobPreconditionFailedError: Precondition,
    async head(key) {
      reads.push('head');
      const row = records.get(key);
      if (!row) throw new NotFound('not found');
      return {
        etag:
          control.metadata === 'missing'
            ? ''
            : control.metadata === 'weak'
              ? 'W/' + row.etag
              : row.etag,
      };
    },
    async get(key, options) {
      reads.push('get');
      assert.equal(options.useCache, false);
      assert.equal(options.access, 'private');
      const row = records.get(key);
      if (!row) {
        control.getHook?.(key);
        return null;
      }
      const value = JSON.stringify(row.value);
      const etag =
        control.transport === 'missing'
          ? ''
          : control.transport === 'different'
            ? '"download-representation"'
            : control.transport === 'weak'
              ? 'W/' + row.etag
              : row.etag;
      control.getHook?.(key);
      return {
        statusCode: 200,
        blob: { etag },
        stream: new Response(value).body,
      };
    },
    async put(key, text, options) {
      writes.push({ key, options });
      if (control.putError) throw control.putError;
      const existing = records.get(key);
      if (options.ifMatch) {
        assert.equal(options.allowOverwrite, true);
        if (options.ifMatch !== existing?.etag)
          throw new Precondition('ETag mismatch');
      } else {
        assert.equal(options.allowOverwrite, false);
        if (existing)
          throw new ProviderError(
            'This blob already exists, enable allowOverwrite',
          );
      }
      seed(key, JSON.parse(text));
    },
  };
  const compiled = { exports: {} };
  const source = ts.transpileModule(
    fs.readFileSync('lib/private-store.ts', 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    },
  ).outputText;
  new Function('require', 'module', 'exports', source)(
    (name) =>
      name === 'server-only'
        ? {}
        : name === '@vercel/blob'
          ? blob
          : require(name),
    compiled,
    compiled.exports,
  );
  return { ...compiled.exports, records, writes, reads, seed, control };
}
(async () => {
  const original = process.env.BLOB_STORE_ID;
  process.env.BLOB_STORE_ID = 'adapter-regression-no-network';
  try {
    const key = 'portfolio-admin/v1/current-profile.json';
    // Large JSON may have a weak, missing or representation-specific download ETag.
    // Writes must use the storage metadata ETag in every case.
    for (const transport of ['weak', 'missing', 'different', 'normal']) {
      const f = fixture();
      f.control.transport = transport;
      f.seed(key, { revision: 'existing', payload: 'x'.repeat(160000) });
      for (let i = 0; i < 3; i++) {
        const expected = f.records.get(key).etag;
        await f.updatePrivateJson('current-profile', (old) => ({
          ...old,
          revision: 'saved-' + i,
        }));
        assert.equal(f.writes.at(-1).options.ifMatch, expected);
      }
      assert.equal(f.records.get(key).value.revision, 'saved-2');
      f.reads.length = 0;
      assert.equal(
        (await f.readPrivateJson('current-profile')).revision,
        'saved-2',
      );
      assert.deepEqual(
        f.reads,
        ['get'],
        'Ordinary public/private reads should not add metadata calls',
      );
    }
    const race = fixture();
    race.seed(key, { revision: 'one', value: 'original' });
    race.control.getHook = () => {
      race.control.getHook = null;
      race.seed(key, { revision: 'two', value: 'saved by another writer' });
    };
    await assert.rejects(
      race.updatePrivateJson('current-profile', (old) => {
        if (old.revision !== 'one')
          throw new race.StorageConflict('Stale revision');
        return { ...old, value: 'must not overwrite' };
      }),
      race.StorageConflict,
    );
    assert.equal(race.writes.length, 0);
    assert.equal(race.records.get(key).value.value, 'saved by another writer');
    const moving = fixture();
    moving.seed(key, { revision: 0 });
    moving.control.getHook = () =>
      moving.seed(key, {
        revision: moving.records.get(key).value.revision + 1,
      });
    await assert.rejects(
      moving.updatePrivateJson('current-profile', (value) => value),
      moving.StorageConflict,
    );
    assert.equal(moving.writes.length, 0);
    for (const metadata of ['missing', 'weak']) {
      const invalid = fixture();
      invalid.seed(key, { revision: 'valid' });
      invalid.control.metadata = metadata;
      await assert.rejects(
        invalid.updatePrivateJson('current-profile', (value) => value),
        invalid.StorageUnavailable,
      );
      assert.equal(invalid.writes.length, 0);
    }
    const permission = fixture();
    permission.seed(key, { revision: 'existing' });
    permission.control.transport = 'missing';
    permission.control.putError = new AccessError('No write permission');
    await assert.rejects(
      permission.updatePrivateJson('current-profile', (old) => old),
      (error) =>
        error === permission.control.putError &&
        !(error instanceof permission.StorageConflict),
    );
    assert.equal(permission.records.get(key).value.revision, 'existing');
    const first = fixture();
    const result = await Promise.allSettled([
      first.updatePrivateJson('current-profile', () => ({ revision: 'A' })),
      first.updatePrivateJson('current-profile', () => ({ revision: 'B' })),
    ]);
    assert.equal(
      result.filter((value) => value.status === 'fulfilled').length,
      1,
    );
    assert.ok(
      result.find((value) => value.status === 'rejected').reason instanceof
        first.StorageConflict,
    );
    const lastSecond = fixture();
    lastSecond.seed(key, { revision: 'one' });
    lastSecond.control.putError = new Precondition('Real write race');
    await assert.rejects(
      lastSecond.updatePrivateJson('current-profile', (old) => old),
      (error) =>
        error instanceof lastSecond.StorageConflict &&
        error.cause === lastSecond.control.putError,
    );
    console.log(
      'Blob update passed: weak/missing/different download ETags, repeated large-profile saves, authoritative metadata, read/write races, safe first creation, bounded retries, provider errors and unchanged ordinary reads.',
    );
  } finally {
    if (original === undefined) delete process.env.BLOB_STORE_ID;
    else process.env.BLOB_STORE_ID = original;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
