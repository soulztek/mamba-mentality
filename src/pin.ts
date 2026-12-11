/*
 * 4-digit PINs for shared phones. Only a salted SHA-256 hash is ever stored,
 * and only in this browser. This is a lock to keep kids out of each other's
 * logs, not bank-level security.
 */
export const PIN_LENGTH = 4;
export const MAX_TRIES = 5;
export const LOCK_MS = 30_000;
export const PIN_NOTE =
  "A PIN is a simple lock for shared phones, not bank-level security.";

export type PinRecord = {
  salt: string;
  hash: string;
  fails: number;
  lockedUntil: number;
};

export function cleanPin(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, PIN_LENGTH);
}
export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function newSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}
export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(digest));
}
export async function makePinRecord(pin: string): Promise<PinRecord> {
  const salt = newSalt();
  return { salt, hash: await hashPin(pin, salt), fails: 0, lockedUntil: 0 };
}
/** Compares in constant time so timing doesn't leak how much matched. */
function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export async function pinMatches(
  rec: PinRecord,
  pin: string,
): Promise<boolean> {
  return sameHash(rec.hash, await hashPin(pin, rec.salt));
}
export function sanitizePin(v: unknown): PinRecord | undefined {
  const p = v as Record<string, unknown> | null;
  if (
    !p ||
    typeof p !== "object" ||
    typeof p.salt !== "string" ||
    !/^[0-9a-f]{16,64}$/.test(p.salt) ||
    typeof p.hash !== "string" ||
    !/^[0-9a-f]{64}$/.test(p.hash)
  )
    return undefined;
  return {
    salt: p.salt,
    hash: p.hash,
    fails:
      typeof p.fails === "number" && p.fails >= 0 ? Math.floor(p.fails) : 0,
    lockedUntil:
      typeof p.lockedUntil === "number" && p.lockedUntil > 0
        ? p.lockedUntil
        : 0,
  };
}
export function secondsLeft(
  rec: Pick<PinRecord, "lockedUntil">,
  now = Date.now(),
) {
  return Math.max(0, Math.ceil((rec.lockedUntil - now) / 1000));
}

export type CheckResult = {
  ok: boolean;
  record: PinRecord;
  message: string;
};
/** Checks a PIN and updates the try counter. The caller saves the returned record. */
export async function checkPin(
  rec: PinRecord,
  pin: string,
  now = Date.now(),
): Promise<CheckResult> {
  const wait = secondsLeft(rec, now);
  if (wait > 0)
    return {
      ok: false,
      record: rec,
      message: `Too many tries. Please wait ${wait} seconds.`,
    };
  if (await pinMatches(rec, pin))
    return {
      ok: true,
      record: { ...rec, fails: 0, lockedUntil: 0 },
      message: "",
    };
  // After a lock has passed, start counting again.
  const before = rec.lockedUntil && rec.lockedUntil <= now ? 0 : rec.fails;
  const fails = before + 1;
  if (fails >= MAX_TRIES)
    return {
      ok: false,
      record: { ...rec, fails, lockedUntil: now + LOCK_MS },
      message: `Too many tries. Please wait ${LOCK_MS / 1000} seconds.`,
    };
  const left = MAX_TRIES - fails;
  return {
    ok: false,
    record: { ...rec, fails, lockedUntil: 0 },
    message: `That PIN isn’t right. ${left} ${left === 1 ? "try" : "tries"} left.`,
  };
}
