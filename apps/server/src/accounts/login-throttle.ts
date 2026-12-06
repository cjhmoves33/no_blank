const MINUTE_MILLISECONDS = 60 * 1000;

const MAX_FAILURES = 5;
const BLOCK_MILLISECONDS = 5 * MINUTE_MILLISECONDS;
const FORGET_MILLISECONDS = 15 * MINUTE_MILLISECONDS;

interface Failures {
  readonly count: number;
  readonly lastAt: number;
  readonly blockedUntil: number | null;
}

type Admission =
  | { readonly kind: "blocked"; readonly until: number }
  | { readonly kind: "countedAsFailure" };

export interface LoginThrottle {
  countUnlessBlocked(loginId: string): Admission;
  uncount(loginId: string): void;
  forgive(loginId: string): void;
}

export function createLoginThrottle(): LoginThrottle {
  const failures = new Map<string, Failures>();
  let sweptAt = Date.now();

  function forgotten(entry: Failures, now: number): boolean {
    return now - entry.lastAt >= FORGET_MILLISECONDS;
  }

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
    countUnlessBlocked(loginId) {
      const now = Date.now();

      sweep(now);

      const found = failures.get(loginId);
      const current =
        found === undefined || forgotten(found, now) ? undefined : found;

      const blockedUntil = current?.blockedUntil ?? null;

      if (blockedUntil !== null && blockedUntil > now) {
        return { kind: "blocked", until: blockedUntil };
      }

      const count = (current?.count ?? 0) + 1;

      failures.set(loginId, {
        count,
        lastAt: now,
        blockedUntil: count >= MAX_FAILURES ? now + BLOCK_MILLISECONDS : null,
      });

      return { kind: "countedAsFailure" };
    },
    uncount(loginId) {
      const found = failures.get(loginId);

      if (found === undefined || found.count <= 1) {
        failures.delete(loginId);

        return;
      }

      failures.set(loginId, {
        count: found.count - 1,
        lastAt: found.lastAt,
        blockedUntil: null,
      });
    },
    forgive(loginId) {
      failures.delete(loginId);
    },
  };
}
