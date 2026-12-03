const MINUTE_MILLISECONDS = 60 * 1000;

const MAX_FAILURES = 5;
const BLOCK_MILLISECONDS = 5 * MINUTE_MILLISECONDS;
const FORGET_MILLISECONDS = 15 * MINUTE_MILLISECONDS;

interface Failures {
  readonly count: number;
  readonly lastAt: number;
  readonly blockedUntil: number | null;
}

export interface LoginThrottle {
  /** 막혀 있으면 풀리는 때(Date.now() 기준 밀리초)를, 아니면 null 을 돌려줍니다. */
  blockedUntil(loginId: string): number | null;
  recordFailure(loginId: string): void;
  recordSuccess(loginId: string): void;
}

/** 계정이 없는 로그인 아이디도 똑같이 세고 막아서, 막히는지로 계정이 있는지 알 수 없게 합니다. */
export function createLoginThrottle(): LoginThrottle {
  const failures = new Map<string, Failures>();

  function current(loginId: string, now: number): Failures | undefined {
    const found = failures.get(loginId);

    if (found === undefined) {
      return undefined;
    }

    const blockEnded = found.blockedUntil !== null && found.blockedUntil <= now;
    const forgotten =
      found.blockedUntil === null && now - found.lastAt >= FORGET_MILLISECONDS;

    if (blockEnded || forgotten) {
      failures.delete(loginId);

      return undefined;
    }

    return found;
  }

  return {
    blockedUntil(loginId) {
      return current(loginId, Date.now())?.blockedUntil ?? null;
    },
    recordFailure(loginId) {
      const now = Date.now();
      const count = (current(loginId, now)?.count ?? 0) + 1;

      failures.set(loginId, {
        count,
        lastAt: now,
        blockedUntil: count >= MAX_FAILURES ? now + BLOCK_MILLISECONDS : null,
      });
    },
    recordSuccess(loginId) {
      failures.delete(loginId);
    },
  };
}
