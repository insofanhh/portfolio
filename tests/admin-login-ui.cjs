/* oxlint-disable typescript/no-require-imports -- Playwright regression helper. */
const assert = require('node:assert/strict');
const path = require('node:path');

module.exports = async function testAdminLogin({
  browser,
  base,
  password,
  directory,
}) {
  for (const mode of ['disabled', 'blocked-chunks', 'enabled']) {
    const context = await browser.newContext({
      javaScriptEnabled: mode !== 'disabled',
      viewport: { width: 393, height: 852 },
      isMobile: true,
      hasTouch: true,
    });
    try {
      if (mode === 'blocked-chunks')
        await context.route(/\/_next\/.*\.js(?:\?|$)/, (route) =>
          route.abort(),
        );
      const page = await context.newPage();
      const requestedPasswords = [];
      page.on('request', (request) => {
        if (new URL(request.url()).searchParams.has('password'))
          requestedPasswords.push(request.method());
      });
      await page.goto(base + '/admin');
      assert.equal(
        await page.locator('.admin-login form').getAttribute('method'),
        'post',
      );
      assert.equal(
        await page.locator('.admin-login form').getAttribute('action'),
        '/api/admin/session',
      );
      await page
        .getByLabel('Mật khẩu quản trị')
        .fill('incorrect-native-password');
      await page
        .getByRole('button', { name: 'Đăng nhập', exact: true })
        .click();
      await page
        .getByRole('alert')
        .filter({ hasText: 'Mật khẩu chưa đúng' })
        .waitFor();
      assert.equal(new URL(page.url()).searchParams.has('password'), false);
      if (mode !== 'enabled')
        assert.equal(new URL(page.url()).searchParams.get('login'), 'invalid');
      await page.screenshot({
        path: path.join(directory, `login-${mode}.png`),
        fullPage: true,
      });
      await page.getByLabel('Mật khẩu quản trị').fill(password);
      // Enter must work with and without React's submit handler.
      await page.getByLabel('Mật khẩu quản trị').press('Enter');
      await page.locator('.admin-form').waitFor();
      assert.equal(
        (await context.request.get(base + '/api/admin/profile')).status(),
        200,
      );
      assert.deepEqual(
        requestedPasswords,
        [],
        'Login must never place credentials in any request URL',
      );
      if (mode === 'disabled')
        await page.locator('noscript .admin-notice').waitFor();
      await context.clearCookies();
      // Remove query strings made by the old GET form, including without JavaScript.
      await page.goto(base + '/admin?password=legacy-url-regression');
      await page.waitForURL(
        (url) => url.pathname === '/admin' && !url.searchParams.has('password'),
      );
      assert.equal(await page.locator('.admin-login').count(), 1);
      const rejected = await context.request.post(base + '/api/admin/session', {
        headers: { Origin: 'https://foreign.example' },
        form: { password },
        maxRedirects: 0,
      });
      assert.equal(rejected.status(), 303);
      assert.equal(rejected.headers().location, '/admin?login=request');
      assert.ok(!rejected.headers()['set-cookie']);
      assert.equal(
        (await context.request.get(base + '/api/admin/profile')).status(),
        401,
      );
      const tooLarge = await context.request.post(base + '/api/admin/session', {
        headers: { Origin: base },
        form: { password: 'x'.repeat(5000) },
        maxRedirects: 0,
      });
      assert.equal(tooLarge.status(), 303);
      assert.equal(tooLarge.headers().location, '/admin?login=request');
    } finally {
      await context.close();
    }
  }
  console.log(
    'Login regression passed: mobile, JavaScript enabled/disabled, blocked chunks, Enter, wrong passwords, bounded native POST, CSRF and clean credential-free URLs.',
  );
};
