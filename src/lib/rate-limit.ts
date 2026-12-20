// Simple in-memory login throttle: 5 failed attempts per 15 minutes per email.
// On serverless hosting each instance keeps its own counter, so this is a
// best-effort brake, not a hard guarantee.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const attempts = new Map<string, { count: number; first: number }>();

/** Records an attempt. Returns false when the email is currently blocked. */
export function checkLoginRate(key: string, now = Date.now()): boolean {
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
