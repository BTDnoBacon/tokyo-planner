import { describe, expect, it } from "vitest";
import { buildTripTimeline, referenceWeekday, type TripCompute } from "./trip-timeline";
import { segmentSignature } from "./schedule";
import type { CuratedTrip } from "./trips";
import type { TransportMode } from "./types";

// 셋 다 서로 1km 이상 떨어져 있고, 마지막 둘은 100m 남짓
const TRIP: CuratedTrip = {
  slug: "t", title: "t", summary: "", kind: "recommended", tags: [], startHour: 9,
  days: [{
    name: "d",
    places: [
      { name: "A", lat: 35.70, lng: 139.70, stayMinutes: 60 },
      { name: "B", lat: 35.71, lng: 139.71, stayMinutes: 30 },
      { name: "C", lat: 35.711, lng: 139.71, stayMinutes: 30, mode: "transit" },
    ],
  }],
};

function recorder(fail: (call: number) => boolean = () => false) {
  const calls: { mode: TransportMode; dep: number; date?: string }[] = [];
  const compute: TripCompute = async (mode, _from, _to, dep, date) => {
    calls.push({ mode, dep, date });
    if (fail(calls.length)) return null;
    return { mode, minutes: 20, steps: [{ type: "train", lineName: "선", minutes: 20 }] };
  };
  return { calls, compute };
}

describe("buildTripTimeline", () => {
  it("뒤 구간의 출발 시각은 앞 구간의 계산 결과를 반영한다", async () => {
    const { calls, compute } = recorder();
    await buildTripTimeline(TRIP, compute, "2026-12-30");
    // 09:00 + 60분 체류 → 10:00, 10:00 + 20분 + 30분 체류 → 10:50
    expect(calls.map((c) => c.dep)).toEqual([600, 650]);
    expect(calls.every((c) => c.date === "2026-12-30")).toBe(true);
  });

  it("장소에 적은 모드를 쓰고, 없으면 거리 기준이다", async () => {
    const { calls, compute } = recorder();
    await buildTripTimeline(TRIP, compute);
    expect(calls.map((c) => c.mode)).toEqual(["transit", "transit"]);
    const near: CuratedTrip = { ...TRIP, days: [{ ...TRIP.days[0], places: TRIP.days[0].places.map((p) => ({ ...p, mode: undefined })) }] };
    const second = recorder();
    await buildTripTimeline(near, second.compute);
    expect(second.calls.map((c) => c.mode)).toEqual(["transit", "walk"]);
  });

  it("계산 결과를 경로 단계·출발 조건 서명과 함께 저장한다", async () => {
    const { compute } = recorder();
    const [day] = await buildTripTimeline(TRIP, compute, "2026-12-30");
    const [a, b] = day.places;
    expect(day.transits[0]).toMatchObject({
      fromId: a.id, toId: b.id, mode: "transit", minutes: 20,
      stepsSignature: segmentSignature(600, "2026-12-30", a, b),
    });
    expect(day.transits[0].steps).toHaveLength(1);
  });

  it("실패한 구간은 비워 두고(임시) 다음 구간을 계속 계산한다", async () => {
    const { calls, compute } = recorder((n) => n === 1);
    const [day] = await buildTripTimeline(TRIP, compute);
    expect(day.transits).toHaveLength(1);
    expect(day.transits[0].fromId).toBe(day.places[1].id);
    // 실패 구간은 임시 15분: 10:00 + 15 + 30 → 10:45
    expect(calls.map((c) => c.dep)).toEqual([600, 645]);
  });
});

describe("referenceWeekday", () => {
  it("JST 기준 다음 수요일, 수요일이면 그날", () => {
    expect(referenceWeekday(new Date("2026-12-28T03:00:00Z"))).toBe("2026-12-30"); // 월
    expect(referenceWeekday(new Date("2026-12-29T16:00:00Z"))).toBe("2026-12-30"); // JST 수 01시
    expect(referenceWeekday(new Date("2026-12-30T15:30:00Z"))).toBe("2027-01-06"); // JST 목
  });
});
