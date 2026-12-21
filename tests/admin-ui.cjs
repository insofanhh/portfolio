/* oxlint-disable typescript/no-require-imports, typescript/no-implied-eval -- CommonJS test harness, matching the existing test suite. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const ts = require('typescript');
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE ||
    'C:/Users/Insofanh/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright',
);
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
  )((name) => overrides[name] || require(name), m, m.exports);
  return m.exports;
}
const { initial, emptyBiography } = load('lib/profile.ts');
const port = Number(process.env.ADMIN_TEST_PORT || 3035),
  base = `http://127.0.0.1:${port}`;
const root = path.resolve('.data');
fs.mkdirSync(root, { recursive: true });
const directory = fs.mkdtempSync(path.join(root, 'admin-ui-'));
const password = crypto.randomBytes(24).toString('base64url'),
  salt = crypto.randomBytes(16).toString('hex');
const serverEnv = {
  ...process.env,
  NODE_ENV: 'production',
  NEXT_BUILD_DIR: process.env.NEXT_BUILD_DIR || '.next',
  PROFILE_STORAGE_DIR: path.join(directory, 'profile'),
  SHARE_STORAGE_DIR: path.join(directory, 'shares'),
  ADMIN_PASSWORD_HASH: `scrypt:${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`,
  ADMIN_SESSION_SECRET: crypto.randomBytes(48).toString('base64url'),
};
delete serverEnv.BLOB_STORE_ID;
delete serverEnv.BLOB_READ_WRITE_TOKEN;
delete serverEnv.VERCEL;
let server, browser;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function start(overrides = {}) {
  const log = fs.openSync(path.join(directory, 'server.log'), 'a');
  server = spawn(
    process.execPath,
    [
      'node_modules/next/dist/bin/next',
      'start',
      '--hostname',
      '127.0.0.1',
      '--port',
      String(port),
    ],
    {
      cwd: process.cwd(),
      env: { ...serverEnv, ...overrides },
      stdio: ['ignore', log, log],
      windowsHide: true,
    },
  );
  fs.closeSync(log);
  for (let i = 0; i < 150; i++) {
    if (server.exitCode !== null)
      throw new Error(
        fs.readFileSync(path.join(directory, 'server.log'), 'utf8'),
      );
    try {
      if ((await fetch(base + '/api/profile')).ok) return;
    } catch {}
    await pause(200);
  }
  throw new Error('Test server did not start.');
}
async function stop() {
  if (!server || server.exitCode !== null) return;
  const exited = new Promise((resolve) => server.once('exit', resolve));
  server.kill();
  await exited;
}
async function api(context, method, endpoint, data, origin = base) {
  return context.request.fetch(base + endpoint, {
    method,
    headers: { Origin: origin },
    ...(data === undefined ? {} : { data }),
  });
}
async function state(context) {
  const r = await api(context, 'GET', '/api/admin/profile');
  assert.equal(r.status(), 200);
  return r.json();
}
async function save(page) {
  const result = page.waitForResponse(
    (response) =>
      response.url() === base + '/api/admin/profile' &&
      response.request().method() === 'PUT',
  );
  await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  return result;
}
async function loaded(page, url = '/') {
  await page.goto(base + url);
  await page.locator('.loading-profile').waitFor({ state: 'hidden' });
}
(async () => {
  try {
    await start();
    browser = await chromium.launch({ headless: true, channel: 'chrome' });
    await require('./admin-login-ui.cjs')({
      browser,
      base,
      password,
      directory,
    });
    const owner = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      acceptDownloads: true,
      reducedMotion: 'reduce',
    });
    const visitor = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      acceptDownloads: true,
      reducedMotion: 'reduce',
    });
    const page = await owner.newPage(),
      publicPage = await visitor.newPage(),
      errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    publicPage.on('pageerror', (error) => errors.push(error.message));
    assert.equal(
      (await api(visitor, 'GET', '/api/admin/profile')).status(),
      401,
    );
    assert.equal(
      (
        await api(visitor, 'PUT', '/api/admin/profile', {
          profile: initial,
          revision: 'initial',
        })
      ).status(),
      401,
    );
    assert.equal(
      (
        await api(
          visitor,
          'POST',
          '/api/admin/session',
          { password },
          'https://foreign.example',
        )
      ).status(),
      403,
    );
    assert.equal(
      (
        await visitor.request.post(base + '/api/admin/session', {
          data: { password },
        })
      ).status(),
      403,
    );
    assert.equal(
      (
        await visitor.request.post(base + '/api/shares', { data: initial })
      ).status(),
      410,
    );
    const adminResponse = await page.goto(base + '/admin');
    assert.match(adminResponse.headers()['x-robots-tag'], /noindex/);
    assert.match(adminResponse.headers()['cache-control'], /no-store/);
    assert.equal(await page.locator('.admin-form').count(), 0);
    await page.getByLabel('Mật khẩu quản trị').fill('incorrect-password');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page
      .getByRole('alert')
      .filter({ hasText: 'Mật khẩu chưa đúng' })
      .waitFor();
    await page.getByLabel('Mật khẩu quản trị').fill(password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.locator('.admin-form').waitFor();
    const cookie = (await owner.cookies()).find(
      (item) => item.name === 'portfolio-owner',
    );
    assert.ok(cookie.httpOnly);
    assert.equal(cookie.sameSite, 'Strict');
    assert.ok(cookie.expires * 1000 > Date.now());
    const original = await state(owner);
    assert.equal(original.revision, 'initial');
    assert.match(
      (await api(owner, 'GET', '/api/admin/profile')).headers()[
        'cache-control'
      ],
      /no-store/,
    );
    assert.equal(
      (
        await api(
          owner,
          'PUT',
          '/api/admin/profile',
          { profile: initial, revision: 'initial' },
          'https://foreign.example',
        )
      ).status(),
      403,
    );
    await loaded(publicPage);
    await publicPage.evaluate(
      (p) =>
        localStorage.setItem(
          'portfolio-studio-draft-v1',
          JSON.stringify({ ...p, name: 'STALE_BROWSER_DRAFT' }),
        ),
      initial,
    );
    await publicPage.reload();
    await publicPage.locator('.loading-profile').waitFor({ state: 'hidden' });
    assert.ok(
      !(await publicPage.textContent('body')).includes('STALE_BROWSER_DRAFT'),
    );
    for (const url of ['/', '/en', '/so-yeu-ly-lich', '/en/profile']) {
      await loaded(publicPage, url);
      assert.equal(
        await publicPage
          .locator('.owner-bar,.back-edit,.editor-dialog,.share-dialog')
          .count(),
        0,
      );
      assert.equal(await publicPage.locator('a[href="/admin"]').count(), 0);
      assert.ok(
        !(await publicPage
          .getByRole('button', { name: 'Chỉnh sửa', exact: true })
          .count()),
      );
    }
    await page
      .getByLabel('Họ và tên', { exact: false })
      .first()
      .fill('Admin Test Owner');
    await page.getByLabel('Ngôn ngữ nội dung').selectOption('en');
    await page
      .getByLabel('Vị trí chuyên môn', { exact: false })
      .fill('Senior Test Engineer');
    assert.equal((await save(page)).status(), 200);
    await page.getByText('Nội dung đã đồng bộ', { exact: true }).waitFor();
    for (const url of ['/', '/en', '/so-yeu-ly-lich', '/en/profile']) {
      await loaded(publicPage, url);
      assert.ok(
        (await publicPage.textContent('body')).includes('Admin Test Owner'),
      );
      if (url.startsWith('/en'))
        assert.ok(
          (await publicPage.textContent('body')).includes(
            'Senior Test Engineer',
          ),
        );
    }
    const imported = structuredClone((await state(owner)).profile);
    imported.name = 'Imported Full Profile';
    imported.projects = Array.from({ length: 5 }, (_, i) => ({
      ...imported.projects[i % imported.projects.length],
      title: 'Project ' + (i + 1),
      en: {
        ...imported.projects[i % imported.projects.length].en,
        title: 'English Project ' + (i + 1),
      },
    }));
    imported.biography = {
      ...emptyBiography(),
      ...imported.biography,
      health: 'PRIVATE_HEALTH_SENTINEL',
      phone: '0900000001',
      education: 'Test University',
      educationPeriod: '2020 - 2024',
      educationMajor: 'Software Engineering',
      educationGrade: 'Excellent',
      family: [
        {
          name: 'PRIVATE_FAMILY_SENTINEL',
          relationship: 'Sibling',
          birthYear: '1990',
          occupation: 'Engineer',
          notes: '',
          education: 'University',
        },
      ],
      en: { ...imported.biography?.en, education: 'English Test University' },
    };
    await page.getByRole('tab', { name: 'Liên kết', exact: true }).click();
    await page
      .locator('input[type="file"][accept=".json,application/json"]')
      .setInputFiles({
        name: 'portfolio-backup.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(imported)),
      });
    assert.equal(
      (await state(owner)).profile.name,
      'Admin Test Owner',
      'Import must not publish before explicit save',
    );
    assert.equal((await save(page)).status(), 200);
    await page.getByText('Nội dung đã đồng bộ', { exact: true }).waitFor();
    const stored = await state(owner);
    assert.equal(
      stored.profile.biography.educationMajor,
      'Software Engineering',
    );
    assert.equal(stored.profile.projects.length, 5);
    await loaded(publicPage);
    await publicPage
      .locator('[data-featured-carousel][data-visible="3"]')
      .waitFor();
    await publicPage.locator('[data-featured-carousel] button').last().click();
    await publicPage.waitForFunction(
      () =>
        Number(
          document.querySelector('[data-featured-carousel]').dataset.selected,
        ) > 0,
    );
    // Uploading an avatar is persisted in the same canonical profile.
    const png = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 80;
      const x = c.getContext('2d');
      x.fillStyle = '#b5f5d1';
      x.fillRect(0, 0, 80, 80);
      return c.toDataURL('image/png').split(',')[1];
    });
    await page.locator('.avatar-upload input[type="file"]').setInputFiles({
      name: 'avatar.png',
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64'),
    });
    await page
      .getByRole('button', { name: 'Lưu thay đổi', exact: true })
      .waitFor({ state: 'visible' });
    assert.equal((await save(page)).status(), 200);
    const uploaded = await state(owner);
    assert.ok(uploaded.profile.avatar.startsWith('data:image/'));
    assert.notEqual(uploaded.profile.avatar, original.profile.avatar);
    // A transient write error preserves the draft and leaves published content unchanged.
    await page.getByRole('tab', { name: 'Thông tin', exact: true }).click();
    await page.getByLabel('Ngôn ngữ nội dung').selectOption('vi');
    await page
      .getByLabel('Họ và tên', { exact: false })
      .first()
      .fill('Draft retained after failure');
    await page.route('**/api/admin/profile', (route) =>
      route.request().method() === 'PUT'
        ? route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Synthetic storage failure' }),
          })
        : route.continue(),
    );
    assert.equal((await save(page)).status(), 503);
    await page
      .getByRole('alert')
      .filter({ hasText: 'Synthetic storage failure' })
      .waitFor();
    assert.equal(
      await page.getByLabel('Họ và tên', { exact: false }).first().inputValue(),
      'Draft retained after failure',
    );
    assert.equal((await state(owner)).profile.name, 'Imported Full Profile');
    await page.unroute('**/api/admin/profile');
    // Expiry can be resolved inline without losing the editor's draft.
    await owner.clearCookies();
    assert.equal((await save(page)).status(), 401);
    await page.getByLabel('Mật khẩu quản trị').waitFor();
    await page.getByLabel('Mật khẩu quản trị').fill(password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.getByLabel('Mật khẩu quản trị').waitFor({ state: 'hidden' });
    assert.equal(
      await page.getByLabel('Họ và tên', { exact: false }).first().inputValue(),
      'Draft retained after failure',
    );
    assert.equal((await save(page)).status(), 200);
    // Stale tabs cannot overwrite another saved version.
    const external = await state(owner);
    assert.equal(
      (
        await api(owner, 'PUT', '/api/admin/profile', {
          profile: { ...external.profile, name: 'Saved in other tab' },
          revision: external.revision,
        })
      ).status(),
      200,
    );
    await page
      .getByLabel('Họ và tên', { exact: false })
      .first()
      .fill('Conflicting draft');
    assert.equal((await save(page)).status(), 409);
    assert.equal(
      await page.getByLabel('Họ và tên', { exact: false }).first().inputValue(),
      'Conflicting draft',
    );
    await page.getByRole('tab', { name: 'Liên kết', exact: true }).click();
    const backupPromise = page.waitForEvent('download');
    await page
      .getByRole('button', { name: 'Xuất bản sao', exact: true })
      .click();
    const backup = await backupPromise;
    const backupPath = path.join(directory, 'draft-backup.json');
    await backup.saveAs(backupPath);
    assert.equal(
      JSON.parse(fs.readFileSync(backupPath, 'utf8')).name,
      'Conflicting draft',
    );
    page.once('dialog', (dialog) => dialog.accept());
    await page
      .getByRole('button', { name: 'Tải dữ liệu mới nhất', exact: true })
      .click();
    await page.getByLabel('Họ và tên', { exact: false }).first().waitFor();
    assert.equal(
      await page.getByLabel('Họ và tên', { exact: false }).first().inputValue(),
      'Saved in other tab',
    );
    const latest = await state(owner);
    await page
      .getByLabel('Phiên bản cần khôi phục')
      .selectOption(latest.history[0].revision);
    const restoredResponse = page.waitForResponse(
      (response) =>
        response.url() === base + '/api/admin/profile' &&
        response.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Khôi phục', exact: true }).click();
    assert.equal((await restoredResponse).status(), 200);
    await page.getByText('Nội dung đã đồng bộ', { exact: true }).waitFor();
    assert.equal(
      (await state(owner)).profile.name,
      'Draft retained after failure',
    );
    // Old browser drafts can be explicitly imported, never silently published.
    await page.evaluate(
      (p) =>
        localStorage.setItem(
          'portfolio-studio-draft-v1',
          JSON.stringify({ ...p, name: 'Legacy import' }),
        ),
      (await state(owner)).profile,
    );
    await page.getByRole('tab', { name: 'Liên kết', exact: true }).click();
    await page
      .getByRole('button', { name: 'Nhập bản nháp trên thiết bị', exact: true })
      .click();
    assert.notEqual((await state(owner)).profile.name, 'Legacy import');
    assert.equal((await save(page)).status(), 200);
    // Hidden biography is absent from public JSON, server HTML/RSC, pages and CV inputs.
    await page
      .getByRole('tab', { name: 'Sơ yếu lý lịch', exact: true })
      .click();
    await page.getByRole('switch', { name: 'Hiển thị sơ yếu lý lịch' }).click();
    assert.equal((await save(page)).status(), 200);
    const privateState = await state(owner);
    assert.equal(
      privateState.profile.biography.health,
      'PRIVATE_HEALTH_SENTINEL',
    );
    const publicData = await (
      await visitor.request.get(base + '/api/profile')
    ).json();
    assert.equal(publicData.profile.biography, undefined);
    for (const url of ['/', '/en', '/so-yeu-ly-lich', '/en/profile']) {
      const response = await visitor.request.get(base + url);
      const html = await response.text();
      assert.ok(
        !html.includes('PRIVATE_HEALTH_SENTINEL') &&
          !html.includes('PRIVATE_FAMILY_SENTINEL'),
      );
      await loaded(publicPage, url);
      assert.ok(
        !(await publicPage.textContent('body')).includes(
          'PRIVATE_HEALTH_SENTINEL',
        ),
      );
    }
    await loaded(publicPage, '/en');
    const [pdf] = await Promise.all([
      publicPage.waitForEvent('download'),
      publicPage
        .getByRole('button', { name: 'Download CV', exact: true })
        .click(),
    ]);
    assert.match(pdf.suggestedFilename(), /-EN\.pdf$/);
    await pdf.saveAs(path.join(directory, 'public-cv-EN.pdf'));
    assert.equal(await publicPage.getByRole('dialog').count(), 0);
    // Old immutable and encoded snapshot links remain readable.
    const old = {
      ...structuredClone(initial),
      name: 'Immutable legacy snapshot',
    };
    const serialized = JSON.stringify(old);
    const id = crypto
      .createHash('sha256')
      .update(serialized)
      .digest('base64url')
      .slice(0, 22);
    fs.mkdirSync(serverEnv.SHARE_STORAGE_DIR, { recursive: true });
    fs.writeFileSync(
      path.join(serverEnv.SHARE_STORAGE_DIR, id + '.json'),
      serialized,
    );
    const shareHttp = spawnSync(process.execPath, ['tests/share-api.cjs'], {
      env: { ...process.env, TEST_BASE_URL: base, LEGACY_SHARE_ID: id },
      encoding: 'utf8',
    });
    assert.equal(shareHttp.status, 0, shareHttp.stderr);
    for (const url of ['/?s=' + id, '/en/profile?s=' + id]) {
      await loaded(publicPage, url);
      assert.ok((await publicPage.textContent('body')).includes(old.name));
    }
    const LZ = require('lz-string');
    await loaded(
      publicPage,
      '/#p=' + LZ.compressToEncodedURIComponent(serialized),
    );
    assert.ok((await publicPage.textContent('body')).includes(old.name));
    // Mobile admin remains a page with reachable save controls and no sideways overflow.
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.getByRole('tab', { name: 'Liên kết', exact: true }).click();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        'Admin overflow at ' + width,
      );
      await page.locator('.editor-footer').scrollIntoViewIfNeeded();
      const b = await page
        .getByRole('button', { name: 'Lưu thay đổi', exact: true })
        .boundingBox();
      assert.ok(
        b &&
          b.x >= 0 &&
          b.x + b.width <= width + 1 &&
          b.y >= 0 &&
          b.y + b.height <= 844,
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.admin-header').scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(directory, 'admin-mobile.png'),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByRole('tab', { name: 'Thông tin', exact: true }).click();
    await page.locator('.admin-header').scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(directory, 'admin-desktop.png'),
      fullPage: true,
    });
    const persistedName = (await state(owner)).profile.name;
    await stop();
    await start();
    assert.equal(
      (await (await fetch(base + '/api/profile')).json()).profile.name,
      persistedName,
    );
    await page.reload();
    await page.locator('.admin-form').waitFor();
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
    await page.getByLabel('Mật khẩu quản trị').waitFor();
    assert.equal((await api(owner, 'GET', '/api/admin/profile')).status(), 401);
    const { SignJWT } = require('jose');
    const expired = await new SignJWT({ role: 'owner' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('owner')
      .setIssuer('portfolio-admin')
      .setAudience('portfolio-admin')
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(
        crypto
          .createHash('sha256')
          .update(serverEnv.ADMIN_SESSION_SECRET)
          .update(serverEnv.ADMIN_PASSWORD_HASH)
          .digest(),
      );
    await owner.addCookies([
      { name: 'portfolio-owner', value: expired, url: base },
    ]);
    assert.equal((await api(owner, 'GET', '/api/admin/profile')).status(), 401);
    // Invalid/expired sessions and unavailable configuration fail closed.
    await owner.addCookies([
      { name: 'portfolio-owner', value: 'invalid-session', url: base },
    ]);
    assert.equal((await api(owner, 'GET', '/api/admin/profile')).status(), 401);
    for (let i = 0; i < 30; i++) {
      const response = await api(visitor, 'POST', '/api/admin/session', {
        password: 'invalid-password',
      });
      if (response.status() === 429) break;
      if (i === 29) assert.fail('Missing durable login throttling');
    }
    await stop();
    await start({ ADMIN_PASSWORD_HASH: '', ADMIN_SESSION_SECRET: '' });
    await page.goto(base + '/admin');
    await page
      .getByText('Chưa thiết lập tài khoản quản trị.', { exact: true })
      .waitFor();
    assert.equal(
      (await api(visitor, 'POST', '/api/admin/session', { password })).status(),
      503,
    );
    assert.equal(
      (await api(visitor, 'GET', '/api/admin/profile')).status(),
      401,
    );
    assert.deepEqual(errors, []);
    console.log(
      'Admin production UI passed: protected login, CSRF, throttling, cross-browser/server persistence, VI/EN, all pages, uploads, import/export, conflict/error/expired-session recovery, hidden-data filtering, direct CV, old links, restore, logout and responsive layout.',
    );
    console.log('QA artifacts: ' + directory);
  } finally {
    if (browser) await browser.close();
    await stop();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
