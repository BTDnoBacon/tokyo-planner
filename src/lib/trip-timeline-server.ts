/**
 * 여행기 빌드용 구간 계산 — 서버 엔진(Node 전용). 여행기 페이지(SSG)만 import 한다.
 * 택시는 쓰지 않는다 (빌드 때 Google Routes API를 부르지 않기 위해).
 */
import type { TripCompute } from "./trip-timeline";
import { computeTransitRoute } from "./engine-server";
import { walkEstimate } from "./segment-mode";

export const computeTripSegment: TripCompute = async (mode, from, to, departureMinutes, travelDate) => {
  if (mode !== "transit") return walkEstimate(from, to);
  const result = computeTransitRoute(from.lat, from.lng, to.lat, to.lng, departureMinutes / 60, travelDate);
  if (!result.ok) return null;
  return { mode: "transit", minutes: result.data.durationMinutes, steps: result.data.steps };
};
