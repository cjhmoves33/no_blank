import { count, eq, sql } from "drizzle-orm";

import type { Db } from "../db/client.js";
import { accounts, sessions } from "../db/schema.js";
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
  /** 비밀번호를 바꿀 때마다 1씩 늘어서, 바꾸기 전에 확인한 로그인으로 만든 세션을 알아볼 수 있습니다. */
  readonly passwordVersion: number;
}

export async function hasAnyAccount(db: Db): Promise<boolean> {
  const [row] = await db.select({ total: count() }).from(accounts);

  return (row?.total ?? 0) > 0;
}

export interface ListedAccount {
  readonly loginId: string;
  readonly name: string;
  readonly createdAt: Date;
}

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

export async function createSoleAccount(
  db: Db,
  { loginId, name, password }: NewAccount,
): Promise<"created" | "accountExists"> {
  if (await hasAnyAccount(db)) {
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
  const passwordHash = await hashPassword(password);

  return db.transaction(async (tx) => {
    const [changed] = await tx
      .update(accounts)
      .set({
        passwordHash,
        passwordVersion: sql`${accounts.passwordVersion} + 1`,
      })
      .where(eq(accounts.loginId, loginId))
      .returning({ id: accounts.id });

    if (changed === undefined) {
      return "noAccount";
    }

    await tx.delete(sessions).where(eq(sessions.accountId, changed.id));

    return "changed";
  });
}

export async function checkLogin(
  db: Db,
  loginId: string,
  password: string,
): Promise<Account | null> {
  const [found] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.loginId, loginId));

  const matches = await verifyEvenWithoutAccount(password, found?.passwordHash);

  return found !== undefined && matches
    ? {
        id: found.id,
        loginId: found.loginId,
        name: found.name,
        passwordVersion: found.passwordVersion,
      }
    : null;
}

let decoyHash: Promise<string> | undefined;

async function verifyEvenWithoutAccount(
  password: string,
  stored: string | undefined,
): Promise<boolean> {
  decoyHash ??= hashPassword("no account has this password");

  const matches = await verifyPassword(password, stored ?? (await decoyHash));

  return stored !== undefined && matches;
}
