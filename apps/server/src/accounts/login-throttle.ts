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
  /**
   * 막혀 있으면 풀리는 때(Date.now() 기준 밀리초)를 돌려줍니다. 막혀 있지 않으면 이 시도를 실패로 먼저 세고
   * null 을 돌려줍니다. 비밀번호를 확인하는 동안 들어온 다른 시도도 이 셈을 보게 하려고 확인하기 전에 셉니다.
   */
  admit(loginId: string): number | null;
  /** 로그인에 성공했으므로 그 아이디의 셈을 지웁니다. */
  forgive(loginId: string): void;
}

/** 계정이 없는 로그인 아이디도 똑같이 세고 막아서, 막히는지로 계정이 있는지 알 수 없게 합니다. */
export function createLoginThrottle(): LoginThrottle {
  const failures = new Map<string, Failures>();
  let sweptAt = Date.now();

  function forgotten(entry: Failures, now: number): boolean {
    return now - entry.lastAt >= FORGET_MILLISECONDS;
  }

  // 같은 아이디로 다시 오지 않는 기록도 남지 않도록, 잊을 때가 된 기록을 가끔 한꺼번에 지웁니다.
  function sweep(now: number): void {
    if (now - sweptAt < FORGET_MILLISECONDS) {
      return;
    }

    sweptAt = now;

    for (const [loginId, entry] of failures) {
      if (forgotten(entry, now)) {
        failures.delete(loginId);
      }
    }
  }

  return {
    admit(loginId) {
      const now = Date.now();

      sweep(now);

      const found = failures.get(loginId);
      const current =
        found === undefined || forgotten(found, now) ? undefined : found;

      const blockedUntil = current?.blockedUntil ?? null;

      if (blockedUntil !== null && blockedUntil > now) {
        return blockedUntil;
      }

      const count = (current?.count ?? 0) + 1;

      failures.set(loginId, {
        count,
        lastAt: now,
        blockedUntil: count >= MAX_FAILURES ? now + BLOCK_MILLISECONDS : null,
      });

      return null;
    },
    forgive(loginId) {
      failures.delete(loginId);
    },
  };
}
