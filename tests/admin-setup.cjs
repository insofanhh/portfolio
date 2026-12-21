/* oxlint-disable typescript/no-require-imports -- Node CLI integration test. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
fs.mkdirSync('.data', { recursive: true });
const directory = fs.mkdtempSync(path.resolve('.data/admin-setup-'));
fs.mkdirSync(path.join(directory, 'scripts'));
const script = path.join(directory, 'scripts/setup-admin.mjs');
fs.copyFileSync('scripts/setup-admin.mjs', script);
const envFile = path.join(directory, '.env.local');
fs.writeFileSync(envFile, 'UNRELATED_SETTING=preserved\n');
const password = crypto.randomBytes(20).toString('base64url').slice(0, 11);
const run = (value, rotate = false) =>
  spawnSync(
    process.execPath,
    [script, '--password-stdin', ...(rotate ? ['--rotate'] : [])],
    { input: value + '\n', encoding: 'utf8' },
  );
let result = run('123456789');
assert.equal(result.status, 1);
assert.equal(fs.readFileSync(envFile, 'utf8'), 'UNRELATED_SETTING=preserved\n');
result = run(password);
assert.equal(result.status, 0, result.stderr);
const original = fs.readFileSync(envFile, 'utf8');
assert.ok(original.includes('UNRELATED_SETTING=preserved'));
assert.ok(!original.includes(password));
assert.ok(!result.stdout.includes(password));
const hash = original.match(/^ADMIN_PASSWORD_HASH=(.+)$/m)[1],
  [, salt, expected] = hash.split(':');
assert.equal(crypto.scryptSync(password, salt, 64).toString('hex'), expected);
assert.ok(original.match(/^ADMIN_SESSION_SECRET=(.+)$/m)[1].length >= 32);
result = run(password);
assert.equal(result.status, 1);
assert.equal(fs.readFileSync(envFile, 'utf8'), original);
result = run(password + 'new', true);
assert.equal(result.status, 0);
assert.notEqual(fs.readFileSync(envFile, 'utf8'), original);
assert.ok(
  fs.readFileSync(envFile, 'utf8').includes('UNRELATED_SETTING=preserved'),
);
console.log(
  'Admin setup passed: validation, hashed credentials, private env file, preserved settings, no secret output and explicit rotation.',
);
