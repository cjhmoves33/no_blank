import { describe, expect, it } from "vitest";

import {
  changesSpeechBubbles,
  isShowing,
  NO_SPEECH_BUBBLES,
  type SpeechBubbles,
  updateSpeechBubbles,
} from "./speech-bubbles";

const MOMO = 1;
const BEAR = 2;

function said(
  bubbles: SpeechBubbles,
  { id, text }: { readonly id: number; readonly text: string },
  now: number,
): SpeechBubbles {
  return updateSpeechBubbles(bubbles, {
    event: { kind: "said", id, text },
    now,
  });
}

/** now 에 그 사람의 말풍선이 떠 있으면 그 글을, 아니면 null 을 돌려줍니다. */
function shownAt(bubbles: SpeechBubbles, id: number, now: number) {
  const bubble = bubbles.get(id);

  return bubble !== undefined && isShowing(bubble, now) ? bubble.text : null;
}

describe("updateSpeechBubbles", () => {
  it("said 를 받으면 그 사람의 말풍선이 4초에 글자당 0.1초를 더한 동안 뜬다", () => {
    const bubbles = said(NO_SPEECH_BUBBLES, { id: MOMO, text: "안녕" }, 10_000);

    expect(shownAt(bubbles, MOMO, 10_000)).toBe("안녕");
    expect(shownAt(bubbles, MOMO, 14_199)).toBe("안녕");
    expect(shownAt(bubbles, MOMO, 14_200)).toBeNull();
  });

  it("50자를 말하면 9초 동안 뜬다", () => {
    const bubbles = said(
      NO_SPEECH_BUBBLES,
      { id: MOMO, text: "가".repeat(50) },
      0,
    );

    expect(shownAt(bubbles, MOMO, 8_999)).not.toBeNull();
    expect(shownAt(bubbles, MOMO, 9_000)).toBeNull();
  });

  it("UTF-16 으로 두 칸인 글자도 한 글자로 센다", () => {
    const bubbles = said(
      NO_SPEECH_BUBBLES,
      { id: MOMO, text: "👍".repeat(10) },
      0,
    );

    expect(shownAt(bubbles, MOMO, 4_999)).not.toBeNull();
    expect(shownAt(bubbles, MOMO, 5_000)).toBeNull();
  });

  it("새로 말하면 앞의 말풍선을 바로 바꾸고, 떠 있는 시간을 새 글로 다시 잰다", () => {
    const first = said(NO_SPEECH_BUBBLES, { id: MOMO, text: "하나" }, 0);
    const second = said(first, { id: MOMO, text: "둘" }, 3_000);

    expect(shownAt(second, MOMO, 3_000)).toBe("둘");
    expect(shownAt(second, MOMO, 7_099)).toBe("둘");
    expect(shownAt(second, MOMO, 7_100)).toBeNull();
  });

  it("occupantLeft 를 받으면 나간 사람의 말풍선만 바로 사라진다", () => {
    const both = said(
      said(NO_SPEECH_BUBBLES, { id: MOMO, text: "안녕" }, 0),
      { id: BEAR, text: "곰" },
      0,
    );
    const left = updateSpeechBubbles(both, {
      event: { kind: "occupantLeft", id: MOMO },
      now: 1_000,
    });

    expect(shownAt(left, MOMO, 1_000)).toBeNull();
    expect(shownAt(left, BEAR, 1_000)).toBe("곰");
  });

  it("연결이 끊기면 모든 말풍선이 사라진다", () => {
    const both = said(
      said(NO_SPEECH_BUBBLES, { id: MOMO, text: "안녕" }, 0),
      { id: BEAR, text: "곰" },
      0,
    );
    const disconnected = updateSpeechBubbles(both, {
      event: { kind: "disconnected" },
      now: 1_000,
    });

    expect(shownAt(disconnected, MOMO, 1_000)).toBeNull();
    expect(shownAt(disconnected, BEAR, 1_000)).toBeNull();
  });
});

describe("changesSpeechBubbles", () => {
  it.each([
    ["said", { kind: "said", id: MOMO, text: "안녕" }, true],
    ["occupantLeft", { kind: "occupantLeft", id: MOMO }, true],
    ["disconnected", { kind: "disconnected" }, true],
    ["자리 비움", { kind: "wentAway", id: MOMO }, false],
    ["돌아옴", { kind: "cameBack", id: MOMO }, false],
    [
      "움직임",
      { kind: "moved", id: MOMO, at: { x: 1, z: 1 }, facing: 0 },
      false,
    ],
  ] as const)(
    "%s 를 받으면 말풍선이 바뀌는지: %s",
    (_label, event, changes) => {
      expect(changesSpeechBubbles(event)).toBe(changes);
    },
  );
});
