/** GET /api/health */
export interface HealthResponse {
  status: "ok" | "error";
  /** 의존성별 상태. 예: { db: 'up' } */
  checks?: Record<string, "up" | "down">;
}
