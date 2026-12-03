import { count, eq } from "drizzle-orm";

import type { Db } from "../db/client.js";
import { accounts } from "../db/schema.js";
import { hashPassword, verifyPassword } from "./password.js";

export interface NewAccount {
  readonly loginId: string;
  readonly name: string;
  readonly password: string;
}

export interface Account {
  readonly id: number;
  readonly loginId: string;
  readonly name: string;
}

/** 회원가입을 열기 전에는 운영자의 계정 하나만 둡니다. */
export async function hasAccount(db: Db): Promise<boolean> {
  const [row] = await db.select({ total: count() }).from(accounts);

  return (row?.total ?? 0) > 0;
}

export interface ListedAccount {
  readonly loginId: string;
  readonly name: string;
  readonly createdAt: Date;
}

/** 만든 차례로 돌려줍니다. 비밀번호 해시는 돌려주지 않습니다. */
export async function listAccounts(db: Db): Promise<ListedAccount[]> {
  return db
    .select({
      loginId: accounts.loginId,
      name: accounts.name,
      createdAt: accounts.createdAt,
    })
    .from(accounts)
    .orderBy(accounts.id);
}

/** 계정이 이미 있으면 만들지 않습니다. */
export async function createAccount(
  db: Db,
  { loginId, name, password }: NewAccount,
): Promise<"created" | "accountExists"> {
  if (await hasAccount(db)) {
    return "accountExists";
  }

  await db
    .insert(accounts)
    .values({ loginId, name, passwordHash: await hashPassword(password) });

  return "created";
}

export async function changePassword(
  db: Db,
  loginId: string,
  password: string,
): Promise<"changed" | "noAccount"> {
  const changed = await db
    .update(accounts)
    .set({ passwordHash: await hashPassword(password) })
    .where(eq(accounts.loginId, loginId))
    .returning({ id: accounts.id });

  return changed.length > 0 ? "changed" : "noAccount";
}

let missingAccountHash: Promise<string> | undefined;

/** 아이디와 비밀번호가 맞으면 그 계정을, 아이디가 없거나 비밀번호가 틀리면 null 을 돌려줍니다. */
export async function checkLogin(
  db: Db,
  loginId: string,
  password: string,
): Promise<Account | null> {
  const [found] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.loginId, loginId));

  // 아이디가 없을 때도 해시를 확인해서, 응답 시간으로 아이디가 있는지 알 수 없게 합니다.
  missingAccountHash ??= hashPassword("no account has this password");

  const matches = await verifyPassword(
    password,
    found?.passwordHash ?? (await missingAccountHash),
  );

  return found !== undefined && matches
    ? { id: found.id, loginId: found.loginId, name: found.name }
    : null;
}
