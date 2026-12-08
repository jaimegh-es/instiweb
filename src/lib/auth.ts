import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function getAdminPassword(): string {
  return (import.meta.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '').trim();
}

function getSigningSecret(): string {
  const explicit = import.meta.env.ADMIN_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET;
  if (explicit) return explicit;
  const pwd = getAdminPassword();
  const fbKey = import.meta.env.FIREBASE_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY || 'instiweb-fallback-salt';
  return createHash('sha256').update(`instiweb-admin:${pwd}:${fbKey}`).digest('hex');
}

export function verifyAdminPassword(input: string): boolean {
  const expected = getAdminPassword();
  if (!expected || !input) return false;
  const hashA = createHash('sha256').update(input).digest();
  const hashB = createHash('sha256').update(expected).digest();
  return timingSafeEqual(hashA, hashB);
}

export function createAdminSessionToken(): string {
  const expiresAt = Date.now() + SESSION_DURATION_MS;
  const payload = `admin:${expiresAt}`;
  const sig = createHmac('sha256', getSigningSecret()).update(payload).digest('hex');
  return `${payload}:${sig}`;
}

export function verifyAdminSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(':');
  if (parts.length !== 3) return false;
  const [role, expStr, sig] = parts;
  if (role !== 'admin') return false;

  const expiresAt = Number(expStr);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;

  const payload = `${role}:${expStr}`;
  const expectedSig = createHmac('sha256', getSigningSecret()).update(payload).digest('hex');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(sigBuf, expectedBuf);
}
