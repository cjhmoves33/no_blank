import { createHash, randomBytes } from "node:crypto";

import { and, eq, gt } from "drizzle-orm";

import type { Db } from "../db/client.js";
import { accounts, sessions } from "../db/schema.js";
import type { Account } from "./accounts.js";

export const SESSION_DAYS = 30;

const TOKEN_BYTES = 32;
const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

export interface SessionAccount {
  readonly id: number;
  readonly name: string;
}

/** 브라우저에 줄 토큰을 돌려줍니다. DB 에는 토큰의 해시만 남기므로, DB 가 새어도 세션을 가로챌 수 없습니다. */
export async function startSession(
  db: Db,
  { id, passwordVersion }: Pick<Account, "id" | "passwordVersion">,
): Promise<string> {
  const token = randomBytes(TOKEN_BYTES).toString("base64url");

  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    accountId: id,
    passwordVersion,
    expiresAt: new Date(Date.now() + SESSION_DAYS * DAY_MILLISECONDS),
  });

  return token;
}

export async function findSessionAccount(
  db: Db,
  token: string,
): Promise<SessionAccount | null> {
  const [found] = await db
    .select({ id: accounts.id, name: accounts.name })
    .from(sessions)
    .innerJoin(
      accounts,
      and(
        eq(sessions.accountId, accounts.id),
        eq(sessions.passwordVersion, accounts.passwordVersion),
      ),
    )
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, new Date()),
      ),
    );

  return found ?? null;
}

export async function endSession(db: Db, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
