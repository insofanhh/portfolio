/* oxlint-disable typescript/no-require-imports -- Node HTTP integration checks. */
const assert = require('node:assert/strict');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
(async () => {
  for (const headers of [{ 'Content-Type': 'application/json' }, { 'Content-Type': 'text/plain' }, { Origin: 'https://foreign.example' }]) {
    const response = await fetch(base + '/api/shares', { method: 'POST', headers, body: '{}' });
    assert.equal(response.status, 410);
    assert.match(response.headers.get('cache-control'), /no-store/);
  }
  assert.equal((await fetch(base + '/api/shares/bad-id')).status, 400);
  assert.equal((await fetch(base + '/api/shares/' + 'a'.repeat(22))).status, 404);
  if (process.env.LEGACY_SHARE_ID) {
    const response = await fetch(base + '/api/shares/' + process.env.LEGACY_SHARE_ID);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).profile.name, 'Immutable legacy snapshot');
  }
  console.log('Share HTTP passed: creation retired with 410, no-store, invalid/missing IDs, legacy snapshot read.');
})().catch(error => { console.error(error); process.exitCode = 1; });
