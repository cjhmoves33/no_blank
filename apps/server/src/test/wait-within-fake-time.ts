import { vi } from "vitest";

const realSetTimeout = globalThis.setTimeout;

const STEP_MILLISECONDS = 100;
const REAL_PAUSE_MILLISECONDS = 10;
const REAL_GRACE_MILLISECONDS = 1000;

function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => realSetTimeout(resolve, milliseconds));
}

export async function waitWithinFakeTime<T>(
  limitMilliseconds: number,
  settled: () => T | undefined,
): Promise<T> {
  if (!vi.isFakeTimers()) {
    throw new Error("fake timers 를 켠 뒤에 불러야 합니다");
  }

  for (
    let advanced = 0;
    advanced < limitMilliseconds;
    advanced += STEP_MILLISECONDS
  ) {
    await pause(REAL_PAUSE_MILLISECONDS);

    const value = settled();

    if (value !== undefined) {
      return value;
    }

    vi.advanceTimersByTime(STEP_MILLISECONDS);
  }

  for (
    let waited = 0;
    waited < REAL_GRACE_MILLISECONDS;
    waited += REAL_PAUSE_MILLISECONDS
  ) {
    await pause(REAL_PAUSE_MILLISECONDS);

    const value = settled();

    if (value !== undefined) {
      return value;
    }
  }

  throw new Error(
    `fake timers 를 ${limitMilliseconds}ms 넘겨도 끝나지 않았습니다`,
  );
}
