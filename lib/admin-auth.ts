import 'server-only';
import { createHash, scrypt as nodeScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { updatePrivateJson, StorageConflict } from './private-store';

const scrypt = promisify(nodeScrypt);
export const SESSION_COOKIE = 'portfolio-owner';
export const SESSION_SECONDS = 8 * 60 * 60;
export function authConfigured() {
  return (
    /^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/.test(
      process.env.ADMIN_PASSWORD_HASH || '',
    ) && (process.env.ADMIN_SESSION_SECRET?.length || 0) >= 32
  );
}
function sessionKey() {
  if (!authConfigured()) throw new Error('Chưa thiết lập tài khoản quản trị.');
  // Rotating either the password or secret invalidates existing sessions.
  return createHash('sha256')
    .update(process.env.ADMIN_SESSION_SECRET!)
    .update(process.env.ADMIN_PASSWORD_HASH!)
    .digest();
}
export async function verifyPassword(password: string) {
  if (!authConfigured() || !password || password.length > 1024) return false;
  const [, salt, expected] = process.env.ADMIN_PASSWORD_HASH!.split(':');
  const actual = (await scrypt(password, salt, 64)) as Buffer;
  return timingSafeEqual(actual, Buffer.from(expected, 'hex'));
}
export async function createSession() {
  return new SignJWT({ role: 'owner' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject('owner')
    .setIssuer('portfolio-admin')
    .setAudience('portfolio-admin')
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(sessionKey());
}
export async function isOwner() {
  if (!authConfigured()) return false;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, sessionKey(), {
      algorithms: ['HS256'],
      issuer: 'portfolio-admin',
      audience: 'portfolio-admin',
      subject: 'owner',
    });
    return payload.role === 'owner';
  } catch {
    return false;
  }
}
// A durable, global owner-login budget also works across serverless instances.
// Do not trust arbitrary client-supplied forwarding headers as rate-limit identities.
export async function consumeLoginAttempt() {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await updatePrivateJson('login-budget', (raw) => {
        const now = Date.now();
        const old = raw as { start: number; count: number } | null;
        const budget =
          old && now - old.start < 15 * 60000 ? old : { start: now, count: 0 };
        if (budget.count >= 20) throw new Error('RATE_LIMIT');
        return { start: budget.start, count: budget.count + 1 };
      });
      return;
    } catch (error) {
      if (error instanceof StorageConflict && attempt < 4) continue;
      throw error;
    }
  }
}
