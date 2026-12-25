import { defineConfig } from "vitest/config";

export default defineConfig({
  // 이 조건이 없으면 @no-blank/shared 의 src 대신 마지막에 빌드한 dist 를 읽습니다.
  ssr: { resolve: { conditions: ["source"] } },
});
