import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const KEY_LEN = 64;
const SALT_BYTES = 16;

// Precomputed valid hash used when email does not exist to prevent login timing leaks.
const DUMMY_PASSWORD_HASH =
  'scrypt$00112233445566778899aabbccddeeff$' +
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' +
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES).toString('hex');
  const derived = (await scrypt(plainPassword, salt, KEY_LEN)) as Buffer;
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(
  plainPassword: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  const candidate = storedHash && storedHash.startsWith('scrypt$') ? storedHash : DUMMY_PASSWORD_HASH;
  const parts = candidate.split('$');
  if (parts.length !== 3) {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) {
    return false;
  }

  const derived = (await scrypt(plainPassword, salt, KEY_LEN)) as Buffer;
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }

  const matches = timingSafeEqual(derived, expected);
  return Boolean(storedHash && storedHash.startsWith('scrypt$') && matches);
}
