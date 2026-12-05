import { speechProblem } from "@no-blank/shared";

export interface SayKeyPress {
  readonly key: string;
  readonly isComposing: boolean;
  readonly repeat: boolean;
  /** 버튼에 포커스가 있으면 Enter 가 그 버튼을 누릅니다. */
  readonly onButton: boolean;
}

export interface SayInputState {
  readonly open: boolean;
  readonly focused: boolean;
  readonly typed: string;
}

export type SayKeyAnswer = "open" | "focus" | "send" | "close";

/** 방 안에서 누른 키가 말하기 입력 칸에 무엇을 하는지 정합니다. 아무것도 하지 않으면 null 입니다. */
export function answerSayKey(
  press: SayKeyPress,
  input: SayInputState,
): SayKeyAnswer | null {
  if (press.isComposing) {
    return null;
  }

  if (press.key === "Escape") {
    return input.open ? "close" : null;
  }

  if (press.key !== "Enter" || press.repeat || press.onButton) {
    return null;
  }

  if (!input.open) {
    return "open";
  }

  if (!input.focused) {
    return "focus";
  }

  return answerTyped(input.typed);
}

function answerTyped(typed: string): SayKeyAnswer | null {
  switch (speechProblem(typed)) {
    case null:
      return "send";
    case "empty":
      return "close";
    case "tooLong":
    case "invisible":
      return null;
  }
}
