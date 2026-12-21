import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes, scryptSync } from 'node:crypto';
import { emitKeypressEvents } from 'node:readline';

const destination = new URL('../.env.local', import.meta.url);
async function readPassword(prompt) {
  if (!process.stdin.isTTY)
    throw new Error(
      'Hãy chạy trong terminal tương tác, hoặc truyền mật khẩu qua stdin với --password-stdin.',
    );
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdout.write(prompt);
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = () => {
      process.stdin.off('keypress', onKey);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
    };
    function onKey(text, key = {}) {
      if (key.ctrl && key.name === 'c') {
        finish();
        reject(new Error('Đã hủy thiết lập.'));
      } else if (key.name === 'return') {
        finish();
        resolve(value);
      } else if (key.name === 'backspace') {
        if (value) {
          value = value.slice(0, -1);
          process.stdout.write('\b \b');
        }
      } else if (
        text &&
        !key.ctrl &&
        !key.meta &&
        [...text].every((character) => character.charCodeAt(0) >= 32)
      ) {
        value += text;
        process.stdout.write('*'.repeat(text.length));
      }
    }
    process.stdin.on('keypress', onKey);
  });
}
try {
  let existing = await readFile(destination, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  if (
    /^ADMIN_PASSWORD_HASH=.+/m.test(existing) &&
    !process.argv.includes('--rotate')
  )
    throw new Error(
      'Đã có tài khoản trong .env.local. Dùng npm run admin:setup -- --rotate nếu muốn đổi mật khẩu và đăng xuất mọi phiên.',
    );
  const fromStdin = process.argv.includes('--password-stdin');
  let password;
  if (fromStdin) {
    const chunks = [];
    let length = 0;
    for await (const chunk of process.stdin) {
      length += chunk.length;
      if (length > 1024) throw new Error('Mật khẩu quá dài.');
      chunks.push(chunk);
    }
    password = Buffer.concat(chunks)
      .toString('utf8')
      .replace(/\r?\n$/, '');
  } else {
    password = await readPassword('Mật khẩu quản trị mới (10–128 ký tự): ');
    if (password !== (await readPassword('Nhập lại mật khẩu: ')))
      throw new Error('Hai mật khẩu không khớp.');
  }
  if (password.length < 10 || password.length > 128)
    throw new Error('Mật khẩu cần từ 10 đến 128 ký tự.');
  const salt = randomBytes(16).toString('hex');
  const values = {
    ADMIN_PASSWORD_HASH: `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`,
    ADMIN_SESSION_SECRET: randomBytes(48).toString('base64url'),
  };
  for (const [key, value] of Object.entries(values)) {
    const expression = new RegExp(`^${key}=.*$`, 'm');
    existing = expression.test(existing)
      ? existing.replace(expression, `${key}=${value}`)
      : existing.trimEnd() + `\n${key}=${value}\n`;
  }
  await writeFile(destination, existing, { encoding: 'utf8', mode: 0o600 });
  console.log(
    'Đã lưu cấu hình vào .env.local. Khởi động lại website rồi mở /admin để đăng nhập. Mật khẩu không được lưu dạng văn bản. Không commit file này.',
  );
  console.log(
    'Vercel: thêm ADMIN_PASSWORD_HASH và ADMIN_SESSION_SECRET từ .env.local vào Environment Variables, kết nối PRIVATE Blob rồi redeploy.',
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
