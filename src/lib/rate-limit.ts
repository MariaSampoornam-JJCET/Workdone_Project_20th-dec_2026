// Simple in-memory login throttle: 5 failed attempts per 15 minutes per key.
// Key = email + client IP, so an attacker cannot lock a real user out from elsewhere.
// On serverless hosting each instance keeps its own counter, so this is a
// best-effort brake, not a hard guarantee.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_KEYS = 5000;
const attempts = new Map<string, { count: number; first: number }>();

function purge(now: number) {
  for (const [key, entry] of attempts) {
    if (now - entry.first > WINDOW_MS) attempts.delete(key);
  }
  // Still too big (a flood of distinct keys): drop the oldest entries.
  while (attempts.size > MAX_KEYS) {
    const oldest = attempts.keys().next().value;
    if (oldest === undefined) break;
    attempts.delete(oldest);
  }
}

/** Records an attempt. Returns false when the key is currently blocked. */
export function checkLoginRate(key: string, now = Date.now()): boolean {
  if (attempts.size >= MAX_KEYS) purge(now);
  const entry = attempts.get(key);
  if (!entry || now - entry.first > WINDOW_MS) {
    attempts.set(key, { count: 1, first: now });
    return true;
  }
  entry.count += 1;
  return entry.count <= MAX_ATTEMPTS;
}

export function clearLoginRate(key: string) {
  attempts.delete(key);
}

export function rateKey(email: string, ip: string) {
  return `${email}|${ip}`;
}
