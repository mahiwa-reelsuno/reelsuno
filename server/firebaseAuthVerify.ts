import crypto from 'node:crypto';
import type { Request } from 'express';

const REELSUNO_PROJECT_ID = 'reelsuno-e37d8';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const EXPECTED_ISSUER = `https://securetoken.google.com/${REELSUNO_PROJECT_ID}`;

export interface VerifiedFirebaseIdentity {
  uid: string;
  emailVerified: boolean;
  authProvider: string | null;
}

export class FirebaseAuthVerificationError extends Error {
  statusCode: number;
  code: 'AUTH_INVALID' | 'AUTH_EXPIRED' | 'AUTH_UNAVAILABLE';

  constructor(
    message: string,
    code: 'AUTH_INVALID' | 'AUTH_EXPIRED' | 'AUTH_UNAVAILABLE' = 'AUTH_INVALID',
    statusCode = 401
  ) {
    super(message);
    this.name = 'FirebaseAuthVerificationError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

interface CertCacheEntry {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CertCacheEntry | null = null;

function parseCacheControlMaxAgeSeconds(headerVal: string | null): number {
  if (!headerVal) return 3600;
  const match = headerVal.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 60 ? Math.min(parsed, 86400) : 3600;
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && now < certCache.expiresAtMs) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    throw new FirebaseAuthVerificationError(
      'Unable to fetch authentication certificates.',
      'AUTH_UNAVAILABLE',
      503
    );
  }
  const certs = (await res.json()) as Record<string, string>;
  const maxAgeSec = parseCacheControlMaxAgeSeconds(res.headers.get('cache-control'));
  certCache = {
    certs,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const raw = Buffer.from(`${normalized}${pad}`, 'base64').toString('utf8');
  return JSON.parse(raw) as T;
}

function decodeBase64UrlBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(`${normalized}${pad}`, 'base64');
}

export interface VerifyOptions {
  certsOverride?: Record<string, string>;
  nowSec?: number;
}

export async function verifyFirebaseIdTokenString(
  rawToken: string,
  options?: VerifyOptions
): Promise<VerifiedFirebaseIdentity> {
  const token = rawToken.trim();
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new FirebaseAuthVerificationError('Malformed authentication token.', 'AUTH_INVALID', 401);
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email_verified?: boolean;
    firebase?: { sign_in_provider?: string };
  };

  try {
    header = decodeBase64UrlJson(headerSeg);
    payload = decodeBase64UrlJson(payloadSeg);
  } catch {
    throw new FirebaseAuthVerificationError('Invalid authentication token encoding.', 'AUTH_INVALID', 401);
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new FirebaseAuthVerificationError('Unsupported authentication token algorithm.', 'AUTH_INVALID', 401);
  }

  const certs =
    options?.certsOverride ?? (await fetchGooglePublicCerts(false));
  let pem = certs[header.kid];
  if (!pem && !options?.certsOverride) {
    const refreshed = await fetchGooglePublicCerts(true);
    pem = refreshed[header.kid];
  }
  if (!pem) {
    throw new FirebaseAuthVerificationError('Authentication signing key is unrecognized.', 'AUTH_INVALID', 401);
  }

  const signingInput = `${headerSeg}.${payloadSeg}`;
  const signature = decodeBase64UrlBuffer(sigSeg);
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(signingInput);
  verifier.end();

  let signatureValid = false;
  try {
    signatureValid = verifier.verify(pem, signature);
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    throw new FirebaseAuthVerificationError('Authentication signature verification failed.', 'AUTH_INVALID', 401);
  }

  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  const clockSkewSec = 300;

  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 60) {
    throw new FirebaseAuthVerificationError('Session expired. Please sign in again.', 'AUTH_EXPIRED', 401);
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + clockSkewSec) {
    throw new FirebaseAuthVerificationError('Authentication token timestamp is invalid.', 'AUTH_INVALID', 401);
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + clockSkewSec) {
    throw new FirebaseAuthVerificationError('Authentication time is invalid.', 'AUTH_INVALID', 401);
  }
  if (payload.iss !== EXPECTED_ISSUER || payload.aud !== REELSUNO_PROJECT_ID) {
    throw new FirebaseAuthVerificationError('Authentication token project mismatch.', 'AUTH_INVALID', 401);
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new FirebaseAuthVerificationError('Authentication subject missing.', 'AUTH_INVALID', 401);
  }

  return {
    uid: payload.sub,
    emailVerified: Boolean(payload.email_verified),
    authProvider:
      typeof payload.firebase?.sign_in_provider === 'string'
        ? payload.firebase.sign_in_provider
        : null,
  };
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return null;
  const trimmed = authHeader.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) return null;
  return match[1].trim();
}

export async function authenticateOptionalFirebaseRequest(
  req: Request
): Promise<VerifiedFirebaseIdentity | null> {
  const bearer = extractBearerToken(req);
  if (!bearer) return null;
  return verifyFirebaseIdTokenString(bearer);
}

export function resetCertCacheForTest(): void {
  certCache = null;
}
