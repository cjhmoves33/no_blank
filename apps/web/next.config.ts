import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // 모노레포 루트부터 의존성을 추적해야 workspace 패키지(@no-blank/shared 등)가 포함됩니다.
  outputFileTracingRoot: path.join(__dirname, "../../"),
  cacheComponents: true,
  partialPrefetching: true,
  // 생략하면 설치된 React Compiler 의 기본값을 쓰는데, 기본값은 버전마다 다를 수 있어서 적어 둡니다(ADR 0007).
  reactCompiler: {
    environment: { enablePreserveExistingMemoizationGuarantees: true },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
