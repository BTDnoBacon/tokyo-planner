/**
 * 여행기 이동 구간 계산 — 편집기 자동 계산(auto-transit)과 같은 규칙으로 앞 구간부터 잇는다.
 * 계산 함수는 주입받는다 (빌드: 서버 엔진, 시험: 가짜).
 */
import type { DayPlan, Place, TransportMode, Transit } from "./types";
import type { SegmentResult } from "./segment-calc";
import { failedSignature, nextScheduledCalculation, scheduledSegments } from "./schedule";
import { autoMode } from "./segment-mode";
import { tripToDays, type CuratedTrip } from "./trips";

/** 실패하면 null — 그 구간은 편집기처럼 임시 시간으로 남는다 */
export type TripCompute = (
  mode: TransportMode, from: Place, to: Place, departureMinutes: number, travelDate?: string,
) => Promise<Pick<SegmentResult, "mode" | "minutes" | "steps"> | null>;

export async function buildTripTimeline(
  trip: CuratedTrip, compute: TripCompute, travelDate?: string,
): Promise<DayPlan[]> {
  const days = tripToDays(trip);
  for (const [dayIndex, day] of days.entries()) {
    const modes = new Map(trip.days[dayIndex].places.map((p, i) => [day.places[i].id, p.mode]));
    const transits: Transit[] = [];
    const previous = new Map<string, string>();
    for (;;) {
      const segment = nextScheduledCalculation(
        scheduledSegments(day.places, transits, trip.startHour, travelDate), previous,
      );
      if (!segment) break;
      const mode = modes.get(segment.to.id) ?? autoMode(segment.from, segment.to);
      const result = await compute(mode, segment.from, segment.to, segment.departureMinutes, travelDate);
      if (!result) {
        previous.set(segment.key, failedSignature(segment.signature));
        continue;
      }
      previous.set(segment.key, segment.signature);
      transits.push({
        fromId: segment.from.id, toId: segment.to.id, mode: result.mode, minutes: result.minutes,
        ...(result.mode === "transit" && result.steps?.length
          ? { steps: result.steps, stepsSignature: segment.signature } : {}),
      });
    }
    day.transits = transits;
  }
  return days;
}

/** 여행기 예시 시각의 기준일 — JST 기준 다음 수요일(오늘이 수요일이면 오늘), "YYYY-MM-DD" */
export function referenceWeekday(now: Date): string {
  const jst = new Date(now.getTime() + 9 * 3600 * 1000);
  const ahead = (3 - jst.getUTCDay() + 7) % 7;
  return new Date(jst.getTime() + ahead * 86400 * 1000).toISOString().slice(0, 10);
}
