import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 생략하면 설치된 React Compiler 의 기본값을 쓰는데, 기본값은 버전마다 다를 수 있어서 적어 둡니다(ADR 0007).
  reactCompiler: {
    environment: { enablePreserveExistingMemoizationGuarantees: true },
  },
};

export default nextConfig;
