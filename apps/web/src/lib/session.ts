import {
  type LoginRequest,
  parseSessionResponse,
  type SessionResponse,
} from "@no-blank/shared";
import { useSyncExternalStore } from "react";

import { apiUrl } from "./api-url";

export type LoginResult = "loggedIn" | "wrong" | "blocked" | "failed";

export type LoggedInAccount = SessionResponse["account"];

const LOGIN_RESULT: Partial<Record<number, LoginResult>> = {
  204: "loggedIn",
  401: "wrong",
  429: "blocked",
};

// 세션 쿠키는 server 의 것이라, 다른 출처인 server 에 보내고 받으려면 credentials: "include" 가 필요합니다(ADR 0006).
export async function logIn(request: LoginRequest): Promise<LoginResult> {
  try {
    const response = await fetch(apiUrl("/api/login"), {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });

    return LOGIN_RESULT[response.status] ?? "failed";
  } catch {
    return "failed";
  }
}

export async function logOut(): Promise<void> {
  const response = await fetch(apiUrl("/api/logout"), {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Logout failed with ${response.status}`);
  }
}

export async function currentAccount(): Promise<LoggedInAccount> {
  const response = await fetch(apiUrl("/api/session"), {
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Session check failed with ${response.status}`);
  }

  return parseSessionResponse(await response.json()).account;
}

export function useLoggedInAccount(): LoggedInAccount {
  return useSyncExternalStore(subscribeToAccount, accountSnapshot, () => null);
}

let account: LoggedInAccount = null;
let latestAskNumber = 0;
const accountListeners = new Set<() => void>();

export function subscribeToAccount(onChange: () => void): () => void {
  accountListeners.add(onChange);

  if (accountListeners.size === 1) {
    askAccount();
  }

  return () => {
    accountListeners.delete(onChange);
  };
}

export function accountSnapshot(): LoggedInAccount {
  return account;
}

function askAccount(): void {
  latestAskNumber += 1;
  const askNumber = latestAskNumber;

  void currentAccount()
    .catch(() => null)
    .then((found) => {
      if (askNumber !== latestAskNumber) {
        return;
      }

      account = found;

      for (const listener of accountListeners) {
        listener();
      }
    });
}
