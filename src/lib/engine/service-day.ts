/** 04시를 하루의 경계로 보는 GTFS 서비스일 규칙 — 엔진과 화면이 이 함수 하나를 쓴다 */
const SERVICE_DAY_START_SECS = 4 * 3600;

/**
 * 달력 날짜 기준 출발 초 → 그 출발이 속한 서비스일의 날짜 차이.
 * 04시 전 출발은 전날 서비스일의 24시+ 시각으로 다룬다 (예: 03:00 → -1).
 */
export function serviceDayOffset(rawSecs: number): number {
  return Math.floor((rawSecs - SERVICE_DAY_START_SECS) / 86400);
}
