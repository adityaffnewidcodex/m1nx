import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface DecodedIdToken {
  uid: string;
  sub: string;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
  auth_time: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  [key: string]: unknown;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const FALLBACK_PROJECT_ID = 'polar-syntax-3h5g6';

function resolveProjectId(): string {
  if (process.env['FIREBASE_PROJECT_ID']) {
    return process.env['FIREBASE_PROJECT_ID'].trim();
  }
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return (parsed.projectId || '').trim() || FALLBACK_PROJECT_ID;
  } catch {
    return FALLBACK_PROJECT_ID;
  }
}

let cachedCerts: Record<string, string> | null = null;
let certsExpiresAt = 0;
let certsFetchedAt = 0;

function parseMaxAgeMs(cacheControl: string | null): number {
  if (!cacheControl) return 60 * 60 * 1000;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 60 * 60 * 1000;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds) || seconds <= 0) return 60 * 60 * 1000;
  return Math.min(seconds, 24 * 60 * 60) * 1000;
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }
  const response = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (HTTP ${response.status}).`);
  }
  const data = (await response.json()) as Record<string, string>;
  cachedCerts = data;
  certsFetchedAt = now;
  certsExpiresAt = now + parseMaxAgeMs(response.headers.get('cache-control'));
  return data;
}

function decodeJsonSegment<T>(segment: string): T {
  const text = Buffer.from(segment, 'base64url').toString('utf8');
  return JSON.parse(text) as T;
}

/**
 * Verifies a Firebase ID token using Google's official X.509 certificates and Node crypto.
 * Avoids loading firebase-admin/jwks-rsa/jose which trigger ERR_REQUIRE_ESM on Vercel Node runtimes.
 */
async function verifyFirebaseIdToken(token: string): Promise<DecodedIdToken> {
  if (!token || typeof token !== 'string') {
    throw new Error('Firebase ID token is missing.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Firebase ID token format.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeJsonSegment<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Unsupported or malformed Firebase token header.');
  }

  let certs = await fetchGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem && Date.now() - certsFetchedAt > 60_000) {
    certs = await fetchGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Firebase token signing key not recognized.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(signatureB64, 'base64url');
  const isSignatureValid = verifier.verify(certPem, signature);
  if (!isSignatureValid) {
    throw new Error('Firebase ID token signature verification failed.');
  }

  const payload = decodeJsonSegment<Record<string, unknown>>(payloadB64);
  const projectId = resolveProjectId();
  const nowSec = Math.floor(Date.now() / 1000);
  const clockSkewSec = 5;

  const exp = typeof payload['exp'] === 'number' ? payload['exp'] : 0;
  const iat = typeof payload['iat'] === 'number' ? payload['iat'] : 0;
  const authTime = typeof payload['auth_time'] === 'number' ? payload['auth_time'] : 0;
  const aud = typeof payload['aud'] === 'string' ? payload['aud'] : '';
  const iss = typeof payload['iss'] === 'string' ? payload['iss'] : '';
  const sub = typeof payload['sub'] === 'string' ? payload['sub'] : '';

  if (exp <= nowSec - clockSkewSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (iat > nowSec + clockSkewSec) {
    throw new Error('Firebase ID token issued-at time is in the future.');
  }
  if (authTime > nowSec + clockSkewSec) {
    throw new Error('Firebase ID token auth_time is in the future.');
  }
  if (aud !== projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (!sub || sub.length > 128) {
    throw new Error('Firebase ID token subject (uid) is invalid.');
  }

  return {
    ...payload,
    uid: sub,
    sub,
    aud,
    iss,
    exp,
    iat,
    auth_time: authTime,
  } as DecodedIdToken;
}

export const adminAuth = {
  verifyIdToken: verifyFirebaseIdToken,
};
