import crypto from 'node:crypto';
import type { Request } from 'express';

const FIREBASE_PROJECT_ID =
  (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'reelsuno-e37d8').trim();
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export const DEFAULT_DAILY_VOICE_CHAR_TARGET = 5000;

export type ConnectionProviderId = 'gemini' | 'openai';
export type ReadinessStatusLabel =
  | 'Connected'
  | 'Not Connected'
  | 'Permission Required'
  | 'Quota Limit'
  | 'Service Unavailable';

export interface VerifiedFirebaseIdentity {
  uid: string;
  email?: string;
  name?: string;
  authProvider?: string;
}

interface EncryptedVaultEntry {
  provider: ConnectionProviderId;
  ivHex: string;
  authTagHex: string;
  cipherHex: string;
  maskedHint: string;
  verifiedAt: string;
  lastCheckedAt: string;
  status: ReadinessStatusLabel;
  models: string[];
  quotaNote: string;
  lastError?: string;
  lastErrorHindi?: string;
}

export interface UsageCounters {
  geminiTextRequests: number;
  geminiTtsCharacters: number;
  geminiTtsRequests: number;
  gptInputTokens: number;
  gptOutputTokens: number;
  videoAnalysisRequests: number;
  voicePreviews: number;
  finalAudioGenerations: number;
  videoRenders: number;
}

interface UserUsageBucket {
  daily: Record<string, UsageCounters>; // key: YYYY-MM-DD
  monthly: Record<string, UsageCounters>; // key: YYYY-MM
  dailyVoiceCharTarget: number;
}

// ── Encryption Key Setup (never writes secrets to disk, never logs) ──
const rawVaultSecret = (process.env.VAULT_ENCRYPTION_KEY || '').trim();
const usingEphemeralVaultKey = rawVaultSecret.length < 16;
const VAULT_MASTER_KEY: Buffer = usingEphemeralVaultKey
  ? crypto.randomBytes(32)
  : crypto.createHash('sha256').update(rawVaultSecret).digest();

// Strict UID-isolated in-memory stores (encrypted at rest for credentials)
const userVaults = new Map<string, Partial<Record<ConnectionProviderId, EncryptedVaultEntry>>>();
const userUsageStore = new Map<string, UserUsageBucket>();
const rateLimitBuckets = new Map<string, number[]>();

// Public x509 cert cache for Firebase ID token RS256 verification
let cachedCerts: { map: Record<string, string>; expiresAt: number } | null = null;

function emptyUsageCounters(): UsageCounters {
  return {
    geminiTextRequests: 0,
    geminiTtsCharacters: 0,
    geminiTtsRequests: 0,
    gptInputTokens: 0,
    gptOutputTokens: 0,
    videoAnalysisRequests: 0,
    voicePreviews: 0,
    finalAudioGenerations: 0,
    videoRenders: 0,
  };
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

export function isUsingEphemeralVaultKey(): boolean {
  return usingEphemeralVaultKey;
}

export function maskApiKey(rawKey: string): string {
  const clean = rawKey.trim();
  if (clean.length <= 6) return '••••••';
  return `••••${clean.slice(-4)}`;
}

function encryptSecret(plain: string): { ivHex: string; authTagHex: string; cipherHex: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VAULT_MASTER_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ivHex: iv.toString('hex'),
    authTagHex: authTag.toString('hex'),
    cipherHex: encrypted.toString('hex'),
  };
}

function decryptSecret(entry: EncryptedVaultEntry): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    VAULT_MASTER_KEY,
    Buffer.from(entry.ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(entry.authTagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(entry.cipherHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.map;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(GOOGLE_CERTS_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Failed to fetch Firebase public certs (HTTP ${res.status}).`);
    }
    const map = (await res.json()) as Record<string, string>;
    const cacheControl = res.headers.get('cache-control') || '';
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
    const maxAgeMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600_000;
    cachedCerts = { map, expiresAt: now + maxAgeMs };
    return map;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cryptographically verifies a Firebase RS256 ID Token against Google's official x509 certs.
 * Rejects expired, malformed, forged, or wrong-project tokens.
 */
export async function verifyFirebaseIdToken(
  req: Request
): Promise<VerifiedFirebaseIdentity | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    name?: string;
    firebase?: { sign_in_provider?: string };
  };

  try {
    header = JSON.parse(base64UrlToBuffer(parts[0]).toString('utf8'));
    payload = JSON.parse(base64UrlToBuffer(parts[1]).toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload.iss !== expectedIssuer) return null;
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

  let certs: Record<string, string>;
  try {
    certs = await fetchGooglePublicCerts();
  } catch {
    return null;
  }

  const certPem = certs[header.kid];
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const sigBuf = base64UrlToBuffer(parts[2]);

  const valid = verifier.verify(certPem, sigBuf);
  if (!valid) return null;

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    authProvider: payload.firebase?.sign_in_provider,
  };
}

/**
 * Simple sliding-window rate limiter keyed by caller identity (UID or IP).
 */
export function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (rateLimitBuckets.get(bucketKey) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxRequests) {
    rateLimitBuckets.set(bucketKey, list);
    return false;
  }
  list.push(now);
  rateLimitBuckets.set(bucketKey, list);
  return true;
}

// ── Live Provider Verification (zero secret logging, strict JSON checks, timeout) ──
export async function verifyGeminiApiKeyLive(apiKey: string): Promise<{
  ok: boolean;
  status: ReadinessStatusLabel;
  models: string[];
  quotaNote: string;
  error?: string;
  errorHindi?: string;
}> {
  const clean = apiKey.trim();
  if (clean.length < 18 || !/^AIza|^AQ\.|[A-Za-z0-9_-]{20,}/.test(clean)) {
    return {
      ok: false,
      status: 'Not Connected',
      models: [],
      quotaNote: 'Not verified',
      error: 'Invalid Gemini API key format.',
      errorHindi: 'Gemini API key का फ़ॉर्मैट सही नहीं है। कृपया Google AI Studio से सही key कॉपी करें।',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=25',
      {
        method: 'GET',
        headers: { 'x-goog-api-key': clean },
        signal: controller.signal,
      }
    );

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return {
        ok: false,
        status: 'Service Unavailable',
        models: [],
        quotaNote: 'Unexpected non-JSON response',
        error: `Gemini returned non-JSON response (HTTP ${res.status}).`,
        errorHindi: 'Gemini सर्वर से सही JSON उत्तर नहीं मिला। थोड़ी देर बाद दोबारा कोशिश करें।',
      };
    }

    const data = (await res.json()) as {
      models?: Array<{ name?: string }>;
      error?: { message?: string; status?: string };
    };

    if (res.status === 429) {
      return {
        ok: false,
        status: 'Quota Limit',
        models: [],
        quotaNote: 'Provider returned HTTP 429 (rate/quota limit).',
        error: 'Gemini API quota or rate limit reached.',
        errorHindi: 'आपकी Gemini API की कोटा/रेट लिमिट पूरी हो गई है। कुछ समय बाद प्रयास करें।',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: 'Not Connected',
        models: [],
        quotaNote: 'Verification failed',
        error: data?.error?.message || `Gemini API rejected key (HTTP ${res.status}).`,
        errorHindi:
          'Gemini API key अमान्य है या अनुमति नहीं है। कृपया सही और सक्रिय API key दर्ज करें।',
      };
    }

    const modelNames = (data.models || [])
      .map((m) => (typeof m.name === 'string' ? m.name.replace(/^models\//, '') : ''))
      .filter(Boolean)
      .slice(0, 12);

    return {
      ok: true,
      status: 'Connected',
      models: modelNames.length > 0 ? modelNames : ['gemini-helium', 'gemini-3.8-flash-tts'],
      quotaNote: 'Live key verified via Models API (actual quota is managed by Google AI Studio).',
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      status: 'Service Unavailable',
      models: [],
      quotaNote: 'Connection error',
      error: isTimeout
        ? 'Gemini verification timed out after 10 seconds.'
        : 'Network error while verifying Gemini API key.',
      errorHindi: isTimeout
        ? 'Gemini कनेक्शन टाइमआउट हो गया। नेटवर्क जांचकर दोबारा कोशिश करें।'
        : 'Gemini से कनेक्ट नहीं हो सका। इंटरनेट या सर्वर स्थिति जांचें।',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyOpenAiApiKeyLive(apiKey: string): Promise<{
  ok: boolean;
  status: ReadinessStatusLabel;
  models: string[];
  quotaNote: string;
  error?: string;
  errorHindi?: string;
}> {
  const clean = apiKey.trim();
  if (clean.length < 20 || !clean.startsWith('sk-')) {
    return {
      ok: false,
      status: 'Not Connected',
      models: [],
      quotaNote: 'Not verified',
      error: 'Invalid OpenAI API key format (expected key starting with sk-).',
      errorHindi: 'OpenAI API key सही नहीं है (यह sk- से शुरू होनी चाहिए)।',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch('https://api.openai.com/v1/models', {
      method: 'GET',
      headers: { Authorization: `Bearer ${clean}` },
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return {
        ok: false,
        status: 'Service Unavailable',
        models: [],
        quotaNote: 'Unexpected non-JSON response',
        error: `OpenAI returned non-JSON response (HTTP ${res.status}).`,
        errorHindi: 'OpenAI सर्वर से सही JSON उत्तर नहीं मिला।',
      };
    }

    const data = (await res.json()) as {
      data?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (res.status === 429) {
      return {
        ok: false,
        status: 'Quota Limit',
        models: [],
        quotaNote: 'OpenAI returned HTTP 429 (rate/quota limit).',
        error: 'OpenAI API quota or billing limit reached.',
        errorHindi: 'OpenAI API कोटा या बिलिंग लिमिट पूरी हो गई है।',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: 'Not Connected',
        models: [],
        quotaNote: 'Verification failed',
        error: data?.error?.message || `OpenAI API rejected key (HTTP ${res.status}).`,
        errorHindi: 'OpenAI API key अमान्य है। ध्यान दें: ChatGPT लॉगिन API एक्सेस नहीं देता।',
      };
    }

    const modelIds = (data.data || [])
      .map((m) => (typeof m.id === 'string' ? m.id : ''))
      .filter((id) => /gpt|o1|o3|o4/i.test(id))
      .slice(0, 12);

    return {
      ok: true,
      status: 'Connected',
      models: modelIds,
      quotaNote: 'Live key verified via OpenAI Models API (API billing is separate from ChatGPT subscription).',
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      status: 'Service Unavailable',
      models: [],
      quotaNote: 'Connection error',
      error: isTimeout
        ? 'OpenAI verification timed out after 10 seconds.'
        : 'Network error while verifying OpenAI API key.',
      errorHindi: isTimeout
        ? 'OpenAI कनेक्शन टाइमआउट हो गया।'
        : 'OpenAI से कनेक्ट नहीं हो सका।',
    };
  } finally {
    clearTimeout(timer);
  }
}

// ── Per-UID Encrypted Vault Operations ──
export function saveUserProviderKey(
  uid: string,
  provider: ConnectionProviderId,
  plainKey: string,
  verification: {
    status: ReadinessStatusLabel;
    models: string[];
    quotaNote: string;
  }
): { maskedHint: string; verifiedAt: string } {
  const enc = encryptSecret(plainKey.trim());
  const now = new Date().toISOString();
  const maskedHint = maskApiKey(plainKey);
  const existing = userVaults.get(uid) || {};
  existing[provider] = {
    provider,
    ...enc,
    maskedHint,
    verifiedAt: now,
    lastCheckedAt: now,
    status: verification.status,
    models: verification.models,
    quotaNote: verification.quotaNote,
  };
  userVaults.set(uid, existing);
  return { maskedHint, verifiedAt: now };
}

export function deleteUserProviderKey(uid: string, provider: ConnectionProviderId): void {
  const existing = userVaults.get(uid);
  if (!existing) return;
  delete existing[provider];
  userVaults.set(uid, existing);
}

export function getUserProviderKeyDecrypted(
  uid: string | undefined,
  provider: ConnectionProviderId
): string | null {
  if (!uid) return null;
  const entry = userVaults.get(uid)?.[provider];
  if (!entry) return null;
  try {
    return decryptSecret(entry);
  } catch {
    return null;
  }
}

export function getUserProviderMetadata(uid: string, provider: ConnectionProviderId) {
  const entry = userVaults.get(uid)?.[provider];
  if (!entry) return null;
  return {
    provider: entry.provider,
    maskedKeyHint: entry.maskedHint,
    verifiedAt: entry.verifiedAt,
    lastCheckedAt: entry.lastCheckedAt,
    status: entry.status,
    models: entry.models,
    quotaNote: entry.quotaNote,
    errorMessage: entry.lastError,
    errorMessageHindi: entry.lastErrorHindi,
  };
}

// ── Per-UID Usage Ledger (Daily + Monthly) ──
function ensureUsageBucket(uid: string): UserUsageBucket {
  let bucket = userUsageStore.get(uid);
  if (!bucket) {
    bucket = {
      daily: {},
      monthly: {},
      dailyVoiceCharTarget: DEFAULT_DAILY_VOICE_CHAR_TARGET,
    };
    userUsageStore.set(uid, bucket);
  }
  return bucket;
}

export function recordUserUsage(
  uid: string | undefined,
  delta: Partial<UsageCounters>
): void {
  if (!uid) return;
  const bucket = ensureUsageBucket(uid);
  const dk = getTodayKey();
  const mk = getMonthKey();
  const daily = bucket.daily[dk] || emptyUsageCounters();
  const monthly = bucket.monthly[mk] || emptyUsageCounters();

  for (const key of Object.keys(delta) as Array<keyof UsageCounters>) {
    const add = Math.max(0, Number(delta[key] || 0));
    if (!Number.isFinite(add) || add <= 0) continue;
    daily[key] += add;
    monthly[key] += add;
  }

  bucket.daily[dk] = daily;
  bucket.monthly[mk] = monthly;
}

export function setUserDailyVoiceCharTarget(uid: string, target: number): number {
  const bucket = ensureUsageBucket(uid);
  const safe = Math.max(500, Math.min(200_000, Math.round(target)));
  bucket.dailyVoiceCharTarget = safe;
  return safe;
}

export function getUserUsageDashboard(uid: string) {
  const bucket = ensureUsageBucket(uid);
  const dk = getTodayKey();
  const mk = getMonthKey();
  const daily = bucket.daily[dk] || emptyUsageCounters();
  const monthly = bucket.monthly[mk] || emptyUsageCounters();
  const target = bucket.dailyVoiceCharTarget || DEFAULT_DAILY_VOICE_CHAR_TARGET;
  const ratio = target > 0 ? daily.geminiTtsCharacters / target : 0;

  return {
    uid,
    dailyDate: dk,
    monthlyPeriod: mk,
    dailyVoiceCharTarget: target,
    targetNote:
      'Application-level ReelSuno daily target only — NOT your Gemini or OpenAI provider API quota.',
    daily,
    monthly,
    warningLevel:
      ratio >= 1 ? ('reached' as const) : ratio >= 0.8 ? ('approaching' as const) : ('none' as const),
  };
}
