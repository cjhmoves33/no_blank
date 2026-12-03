import {
  randomBytes,
  scrypt,
  type ScryptOptions,
  timingSafeEqual,
} from "node:crypto";

// OWASP Password Storage Cheat Sheet 이 scrypt 에 권하는 조합 가운데 32 MiB 를 쓰는 것입니다.
// https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt
const COST = 2 ** 15;
const BLOCK_SIZE = 8;
const PARALLELIZATION = 3;
const SALT_BYTES = 16;
const KEY_BYTES = 32;
const MAX_MEMORY = 64 * 1024 * 1024;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const options = { N: COST, r: BLOCK_SIZE, p: PARALLELIZATION };
  const key = await derive(password, salt, options);

  return [
    "scrypt",
    options.N,
    options.r,
    options.p,
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$");
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [algorithm, N, r, p, salt, key] = stored.split("$");

  const expected = Buffer.from(key ?? "", "base64");

  if (
    algorithm !== "scrypt" ||
    salt === undefined ||
    expected.length !== KEY_BYTES
  ) {
    throw new Error("Unknown password hash format");
  }

  const actual = await derive(password, Buffer.from(salt, "base64"), {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });

  return timingSafeEqual(actual, expected);
}

function derive(
  password: string,
  salt: Buffer,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      KEY_BYTES,
      { ...options, maxmem: MAX_MEMORY },
      (err, key) => {
        if (err === null) {
          resolve(key);
        } else {
          reject(err);
        }
      },
    );
  });
}
