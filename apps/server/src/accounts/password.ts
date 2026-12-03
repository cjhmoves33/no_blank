import {
  randomBytes,
  scrypt,
  type ScryptOptions,
  timingSafeEqual,
} from "node:crypto";

// OWASP Password Storage Cheat Sheet 이 scrypt 에 권하는 값 가운데 메모리를 가장 적게(32 MiB) 쓰는 조합입니다.
// 값을 바꿔도 이미 저장한 해시를 확인할 수 있도록, 해시 문자열에 함께 적어 둡니다.
const COST = 2 ** 15;
const BLOCK_SIZE = 8;
const PARALLELIZATION = 3;
const SALT_BYTES = 16;
const KEY_BYTES = 32;
const MAX_MEMORY = 64 * 1024 * 1024;

/** `scrypt$N$r$p$솔트$키` 꼴로, 솔트와 키는 base64 입니다. */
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
