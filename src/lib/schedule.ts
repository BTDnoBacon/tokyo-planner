import type { Place, Transit } from "./types";

export interface ScheduleBlock {
  type: "place" | "transit";
  key: string;
  start: number;
  end: number;
  placeIndex?: number;
  fromId?: string;
  toId?: string;
  arrival?: number;
  waitMinutes?: number;
  lateMinutes?: number;
  bufferMinutes?: number;
}

/** 아직 계산되지 않은 이동 구간에 임시로 쓰는 시간(분) */
export const PROVISIONAL_TRANSIT_MINUTES = 15;

/** 이동 구간 키 — 시각표 블록·화면 펼침 상태가 같은 형식을 쓴다 */
export function segmentKey(fromId: string, toId: string) {
  return `${fromId}-${toId}`;
}

/** 화면과 경로 계산이 공유하는 시각표. 자정 이후도 24시간 이상의 분을 유지한다. */
export function buildSchedule(places: Place[], transits: Transit[], startHour: number) {
  let cursor = startHour * 60;
  const blocks: ScheduleBlock[] = [];
  places.forEach((place, i) => {
    const arrival = cursor;
    const start = Math.max(arrival, place.appointmentMinutes ?? arrival);
    const end = start + place.stayMinutes;
    const bufferMinutes = i < places.length - 1 ? (place.bufferMinutes ?? 0) : 0;
    blocks.push({ type: "place", key: place.id, start, end, placeIndex: i, arrival,
      waitMinutes: start - arrival,
      lateMinutes: place.appointmentMinutes === undefined ? 0 : Math.max(0, arrival - place.appointmentMinutes),
      bufferMinutes });
    cursor = end + bufferMinutes;
    const next = places[i + 1];
    if (!next) return;
    const transit = transits.find((t) => t.fromId === place.id && t.toId === next.id);
    const minutes = transit?.minutes ?? PROVISIONAL_TRANSIT_MINUTES;
    blocks.push({
      type: "transit", key: segmentKey(place.id, next.id), start: cursor, end: cursor + minutes,
      fromId: place.id, toId: next.id,
    });
    cursor += minutes;
  });
  return { blocks, end: cursor };
}

export interface ScheduledSegment {
  key: string;
  signature: string;
  from: Place;
  to: Place;
  departureMinutes: number;
  transit?: Transit;
}

export function scheduledSegments(
  places: Place[], transits: Transit[], startHour: number, travelDate?: string,
): ScheduledSegment[] {
  return buildSchedule(places, transits, startHour).blocks
    .filter((block) => block.type === "transit")
    .map((block) => {
      const from = places.find((p) => p.id === block.fromId)!;
      const to = places.find((p) => p.id === block.toId)!;
      return {
        key: block.key,
        signature: JSON.stringify([block.start, travelDate, from.lat, from.lng, to.lat, to.lng]),
        from, to, departureMinutes: block.start,
        transit: transits.find((t) => t.fromId === from.id && t.toId === to.id),
      };
    });
}

/** 계산에 실패한 구간의 기록 — 같은 출발 조건에서는 다시 고르지 않고 다음 구간으로 넘어간다 */
export function failedSignature(signature: string) {
  return `fail:${signature}`;
}

/** 복원된 값과 수동 입력은 유지하되, 출발 조건이 달라진 전철만 앞에서부터 갱신한다. */
export function nextScheduledCalculation(
  segments: ScheduledSegment[], previous: Map<string, string>,
): ScheduledSegment | undefined {
  // 앞 구간을 계산하기 전에 뒤 구간의 기준 시각까지 기록해야 연쇄 변경을 감지한다.
  for (const segment of segments) {
    if (segment.transit && (!previous.has(segment.key) || segment.transit.mode !== "transit")) {
      previous.set(segment.key, segment.signature);
    }
  }
  return segments.find((segment) => !segment.transit
    ? previous.get(segment.key) !== failedSignature(segment.signature)
    : segment.transit.mode === "transit" && previous.get(segment.key) !== segment.signature);
}
