import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { siteSettings, users } from '../db/schema.ts';

export interface AppUserRow {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone: string;
  role: string;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  appUser?: AppUserRow;
  isPasscodeAdmin?: boolean;
}

const DEFAULT_ADMIN_EMAIL = 'adityawhy123dpa@gmail.com';
const ADMIN_AUTH_SETTING_KEY = 'admin_auth';
const ADMIN_TOKEN_PREFIX = 'adm_';
const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Ephemeral signing secret fallback kept strictly in server memory (never hardcoded or written to disk)
const SESSION_SECRET = process.env['ADMIN_SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');
const revokedTokenIds = new Set<string>();

// Simple in-memory brute-force throttling per client IP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

export function checkPasscodeRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordPasscodeFailure(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearPasscodeFailures(ip: string): void {
  loginAttempts.delete(ip);
}

export function hashPasscode(passcode: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasscodeHash(passcode: string, salt: string, storedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(passcode, salt, 64);
    const expected = Buffer.from(storedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyPlainPasscodeTimingSafe(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env['DATABASE_URL'] ||
      process.env['POSTGRES_URL'] ||
      process.env['SQL_HOST']
  );
}

export async function getAdminPasscodeRecord(): Promise<{
  envConfigured: boolean;
  dbConfigured: boolean;
  salt?: string;
  hash?: string;
}> {
  const envPass = (process.env['ADMIN_PASSCODE'] || '').trim();
  const envConfigured = envPass.length > 0;
  if (!isDatabaseConfigured()) {
    return { envConfigured, dbConfigured: false };
  }
  try {
    const rows = await db
      .select({ value: siteSettings.value })
      .from(siteSettings)
      .where(eq(siteSettings.key, ADMIN_AUTH_SETTING_KEY))
      .limit(1);

    const val = rows[0]?.value as { salt?: string; hash?: string } | undefined;
    const dbConfigured = Boolean(val && typeof val.salt === 'string' && typeof val.hash === 'string');

    return {
      envConfigured,
      dbConfigured,
      salt: dbConfigured ? val!.salt : undefined,
      hash: dbConfigured ? val!.hash : undefined,
    };
  } catch (err) {
    if (envConfigured) {
      console.warn('Admin passcode DB lookup skipped (using ADMIN_PASSCODE env):', err);
      return { envConfigured: true, dbConfigured: false };
    }
    throw err;
  }
}

export async function saveAdminPasscodeHash(passcode: string): Promise<void> {
  const { salt, hash } = hashPasscode(passcode);
  await db
    .insert(siteSettings)
    .values({
      key: ADMIN_AUTH_SETTING_KEY,
      value: { salt, hash, updatedAt: new Date().toISOString() },
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: {
        value: { salt, hash, updatedAt: new Date().toISOString() },
        updatedAt: new Date(),
      },
    });
}

export async function verifySubmittedAdminPasscode(passcode: string): Promise<boolean> {
  const envPass = (process.env['ADMIN_PASSCODE'] || '').trim();
  if (envPass.length > 0) {
    return verifyPlainPasscodeTimingSafe(passcode, envPass);
  }
  const record = await getAdminPasscodeRecord();
  if (record.dbConfigured && record.salt && record.hash) {
    return verifyPasscodeHash(passcode, record.salt, record.hash);
  }
  return false;
}

export function issueAdminSessionToken(): string {
  const payload = {
    jti: crypto.randomBytes(12).toString('hex'),
    role: 'admin',
    exp: Date.now() + ADMIN_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${ADMIN_TOKEN_PREFIX}${encoded}.${sig}`;
}

export function verifyAdminSessionToken(token: string): { jti: string } | null {
  if (!token.startsWith(ADMIN_TOKEN_PREFIX)) return null;
  const body = token.slice(ADMIN_TOKEN_PREFIX.length);
  const dot = body.indexOf('.');
  if (dot <= 0) return null;
  const encoded = body.slice(0, dot);
  const sig = body.slice(dot + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  try {
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      jti?: string;
      role?: string;
      exp?: number;
    };
    if (parsed.role !== 'admin' || !parsed.jti || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    if (revokedTokenIds.has(parsed.jti)) return null;
    return { jti: parsed.jti };
  } catch {
    return null;
  }
}

export function revokeAdminSessionToken(token: string): void {
  const verified = verifyAdminSessionToken(token);
  if (verified) {
    revokedTokenIds.add(verified.jti);
  }
}

export function isConfiguredAdminEmail(email: string | undefined, emailVerified: boolean | undefined): boolean {
  if (!email) return false;
  if (emailVerified === false) return false;
  const envAdmins = (process.env['ADMIN_EMAILS'] || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const normalized = email.trim().toLowerCase();
  if (envAdmins.length > 0) {
    return envAdmins.includes(normalized);
  }
  return normalized === DEFAULT_ADMIN_EMAIL;
}

export async function syncUserFromToken(decoded: DecodedIdToken): Promise<AppUserRow> {
  const email = (decoded.email ?? '').trim().toLowerCase();
  const displayName = typeof decoded.name === 'string' ? decoded.name.trim() : '';
  const shouldBeAdmin = isConfiguredAdminEmail(email, decoded.email_verified);

  const existingRows = await db
    .select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      name: users.name,
      phone: users.phone,
      role: users.role,
    })
    .from(users)
    .where(eq(users.uid, decoded.uid))
    .limit(1);

  if (existingRows.length > 0) {
    const existing = existingRows[0];
    const nextRole = shouldBeAdmin ? 'admin' : existing.role;
    const nextName = existing.name || displayName;
    if (existing.email !== email || existing.role !== nextRole || existing.name !== nextName) {
      const updated = await db
        .update(users)
        .set({ email, name: nextName, role: nextRole, updatedAt: new Date() })
        .where(eq(users.uid, decoded.uid))
        .returning({
          id: users.id,
          uid: users.uid,
          email: users.email,
          name: users.name,
          phone: users.phone,
          role: users.role,
        });
      return updated[0];
    }
    return existing;
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      name: displayName,
      role: shouldBeAdmin ? 'admin' : 'customer',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        updatedAt: new Date(),
      },
    })
    .returning({
      id: users.id,
      uid: users.uid,
      email: users.email,
      name: users.name,
      phone: users.phone,
      role: users.role,
    });

  return inserted[0];
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  if (token.startsWith(ADMIN_TOKEN_PREFIX)) {
    const verified = verifyAdminSessionToken(token);
    if (verified) {
      req.isPasscodeAdmin = true;
      req.appUser = {
        id: 0,
        uid: 'admin-passcode',
        email: 'admin@m1nxstore.in',
        name: 'Store Administrator',
        phone: '',
        role: 'admin',
      };
    }
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.appUser = await syncUserFromToken(decoded);
  } catch {
    // Proceed unauthenticated for optional routes
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token missing.' });
    return;
  }
  if (token.startsWith(ADMIN_TOKEN_PREFIX)) {
    const verified = verifyAdminSessionToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Admin session expired or invalid. Please unlock again.' });
      return;
    }
    req.isPasscodeAdmin = true;
    req.appUser = {
      id: 0,
      uid: 'admin-passcode',
      email: 'admin@m1nxstore.in',
      name: 'Store Administrator',
      phone: '',
      role: 'admin',
    };
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.appUser = await syncUserFromToken(decoded);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAuth(req, res, () => {
    if (!req.appUser || req.appUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    next();
  });
};
