import type { Metadata } from "next";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "로그인 · no_blank",
};

export default function Login() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f3ecfa]">
      <LoginForm />
    </main>
  );
}
