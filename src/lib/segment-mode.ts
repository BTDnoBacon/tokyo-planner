/**
 * 거리 기준 이동 모드 판단 — 네트워크·워커가 없는 순수 로직.
 * 편집기 자동 계산(segment-calc)과 여행기 빌드(trip-timeline-server)가 함께 쓴다.
 */
import type { Place, TransportMode } from "./types";
import { distanceMeters, walkSecsForMeters } from "./engine/geo";

/** 이 거리 미만이면 자동 계산 기본 모드를 도보로 */
export const AUTO_WALK_THRESHOLD_M = 800;

type Point = Pick<Place, "lat" | "lng">;

export function segmentDistanceMeters(from: Point, to: Point): number {
  return distanceMeters(from.lat, from.lng, to.lat, to.lng);
}

/** 도보 거리 근사 — 네트워크 불필요 */
export function walkEstimate(from: Point, to: Point): { mode: "walk"; minutes: number } {
  const meters = segmentDistanceMeters(from, to);
  return {
    mode: "walk",
    minutes: Math.max(1, Math.ceil(walkSecsForMeters(meters) / 60)),
  };
}

/** 자동 계산의 기본 모드 — 거리 기반 */
export function autoMode(from: Point, to: Point): TransportMode {
  return segmentDistanceMeters(from, to) < AUTO_WALK_THRESHOLD_M ? "walk" : "transit";
}
