"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { logIn, type LoginResult } from "@/lib/session";
import { LIVE_BUTTON, LOCKED_BUTTON } from "@/scene/door-label";

const PROBLEM_TEXT: Record<Exclude<LoginResult, "loggedIn">, string> = {
  wrong: "아이디나 비밀번호가 맞지 않습니다",
  blocked: "여러 번 틀려서 잠시 막았습니다. 몇 분 뒤에 다시 시도해 주세요",
  failed: "로그인하지 못했습니다. 잠시 뒤에 다시 시도해 주세요",
};

const INPUT =
  "h-11 rounded-full border-2 border-[#d9c8f3] bg-white px-4 text-[15px] text-[#3a3046] outline-none";

export function LoginForm() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    const form = new FormData(event.currentTarget);

    setSending(true);

    const result = await logIn({
      loginId: textOf(form, "loginId"),
      password: textOf(form, "password"),
    });

    if (result === "loggedIn") {
      router.replace("/");

      return;
    }

    setSending(false);
    setProblem(PROBLEM_TEXT[result]);
  }

  return (
    <form
      className="flex w-[320px] flex-col gap-2.5 rounded-[22px] bg-white/90 p-5 shadow-[0_10px_30px_rgba(120,90,140,0.22)]"
      onSubmit={(event) => {
        void submit(event);
      }}
    >
      <h1 className="pl-1 text-lg font-bold text-[#3a3046]">로그인</h1>
      <input
        name="loginId"
        aria-label="아이디"
        placeholder="아이디"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        className={INPUT}
      />
      <input
        name="password"
        type="password"
        aria-label="비밀번호"
        placeholder="비밀번호"
        autoComplete="current-password"
        required
        className={INPUT}
      />
      <button
        type="submit"
        disabled={sending}
        className={sending ? LOCKED_BUTTON : LIVE_BUTTON}
      >
        {sending ? "로그인하는 중" : "로그인"}
      </button>
      {problem === null ? null : (
        <p role="alert" className="pl-4 text-xs text-[#c2506a]">
          {problem}
        </p>
      )}
    </form>
  );
}

function textOf(form: FormData, name: string): string {
  const value = form.get(name);

  return typeof value === "string" ? value : "";
}
