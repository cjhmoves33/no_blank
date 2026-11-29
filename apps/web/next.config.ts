import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // 모노레포 루트부터 의존성을 추적해야 workspace 패키지(@no-blank/shared 등)가 포함됩니다.
  outputFileTracingRoot: path.join(__dirname, "../../"),
  cacheComponents: true,
  partialPrefetching: true,
  redirects() {
    return [
      // `/`는 나중에 홈이 됩니다. 영구 이동은 브라우저가 기억하므로 임시 이동으로 둡니다.
      { source: "/", destination: "/gym", permanent: false },
    ];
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
