import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/** scrypt with N = 2^16, r = 8, p = 1 (64 MiB). Stored as scrypt$<log2 N>$<r>$<p>$<salt>$<hash>, base64url. */
const LOG_N = 16, R = 8, P = 1, KEYLEN = 32;
export const MIN_PASSWORD = 10;

function derive(password: string, salt: Buffer, logN: number, r: number, p: number, keylen: number) {
  const N = 2 ** logN;
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, keylen, { N, r, p, maxmem: 256 * N * r }, (err, key) =>
      err ? reject(err) : resolve(key)));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, LOG_N, R, P, KEYLEN);
  return ["scrypt", LOG_N, R, P, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, logN, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const key = await derive(password, Buffer.from(salt, "base64url"), Number(logN), Number(r), Number(p), expected.length);
  return timingSafeEqual(key, expected);
}

/** Checked when the email matches no admin, so a wrong email takes as long as a wrong password. */
export const DUMMY_HASH = "scrypt$16$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
