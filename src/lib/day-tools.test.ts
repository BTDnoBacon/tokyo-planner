import { describe, it, expect } from "vitest";
import { suggestOrder, withLodging, withoutLodging, formatDayTime, formatDuration, formatDate, formatShortDate } from "./day-tools";
import { buildSchedule, scheduledSegments } from "./schedule";
import type { Place, DayPlan } from "./types";

const place = (id: string, lng: number, extras: Partial<Place> = {}): Place => ({
  id, name: id, lat: 35.7, lng, stayMinutes: 60, order: 1, ...extras,
});

describe("예약·여유 시간", () => {
  const places = [place("a", 139.7, { bufferMinutes: 10 }), place("b", 139.8, { appointmentMinutes: 720 }), place("c", 139.9)];
  const transits = [{ fromId: "a", toId: "b", mode: "transit" as const, minutes: 30 }];
  it("도착 10:40, 예약 12:00이면 80분 대기하고 13:00에 다음 이동", () => {
    const { blocks } = buildSchedule(places, transits, 9);
    const booking = blocks.find((b) => b.key === "b")!;
    expect([booking.arrival, booking.start, booking.waitMinutes, booking.lateMinutes]).toEqual([640, 720, 80, 0]);
    expect(scheduledSegments(places, transits, 9)[1].departureMinutes).toBe(780);
  });
  it("늦으면 실제 도착부터 체류하고 뒤 일정을 밀어낸다", () => {
    const { blocks } = buildSchedule(places, transits, 11);
    const booking = blocks.find((b) => b.key === "b")!;
    expect([booking.start, booking.lateMinutes, booking.end]).toEqual([760, 40, 820]);
  });
  it("다음 날 00:30 예약과 마지막 장소의 불필요한 휴식을 처리한다", () => {
    const { blocks, end } = buildSchedule([place("a", 139.7, { appointmentMinutes: 1470, bufferMinutes: 30 })], [], 23);
    expect(blocks[0].waitMinutes).toBe(90);
    expect(end).toBe(1530);
    expect(formatDayTime(end)).toBe("+1일 01:30");
  });
});

describe("숙소 왕복", () => {
  const hotel = place("hotel", 139.7);
  const day: DayPlan = { places: [hotel, place("visit", 139.8, { appointmentMinutes: 720 })], transits: [] };
  it("방문 장소·예약을 보존하고 숙소 중복 없이 교체·해제한다", () => {
    const wrapped = withLodging(day, hotel);
    expect(wrapped.places.map((p) => p.lodgingRole)).toEqual(["start", undefined, "end"]);
    expect(wrapped.places.map((p) => p.stayMinutes)).toEqual([0, 60, 0]);
    expect(new Set(wrapped.places.map((p) => p.id)).size).toBe(3);
    expect(withLodging(wrapped, hotel).places).toHaveLength(3);
    const cleared = withoutLodging(wrapped);
    expect(cleared.places).toHaveLength(1);
    expect(cleared.places[0].appointmentMinutes).toBe(720);
  });
  it("여러 일차에 각각 독립 ID를 부여한다", () => {
    const a = withLodging(day, hotel);
    const b = withLodging({ places: [], transits: [] }, hotel);
    expect(a.places[0].id).not.toBe(b.places[0].id);
  });
});

describe("방문 순서 제안", () => {
  const zigzag = [place("a", 139.0), place("b", 139.3), place("c", 139.1), place("d", 139.4)];
  it("양 끝은 유지하고 왕복하는 방문 순서를 줄이며 원본은 변경하지 않는다", () => {
    const result = suggestOrder(zigzag);
    expect(result.places.map((p) => p.id)).toEqual(["a", "c", "b", "d"]);
    expect(result.afterMeters).toBeLessThan(result.beforeMeters);
    expect(zigzag.map((p) => p.id)).toEqual(["a", "b", "c", "d"]);
  });
  it.each([{ appointmentMinutes: 720 }, { completed: true }, { lodgingRole: "start" as const }])("고정 지점은 이동하거나 넘지 않는다: %j", (extra) => {
    const input = zigzag.map((p, i) => i === 1 ? { ...p, ...extra } : p);
    expect(suggestOrder(input).places.map((p) => p.id)).toEqual(input.map((p) => p.id));
  });
  it("31곳 이상은 무거운 탐색을 실행하지 않는다", () => {
    const input = Array.from({ length: 31 }, (_, i) => place(String(i), 139 + (i % 3) / 10));
    expect(suggestOrder(input).places).toEqual(input);
  });
});

describe("formatDuration", () => {
  it("1시간 미만은 분, 정각은 시간만, 나머지는 시간+분", () => {
    expect(formatDuration(45)).toBe("45분");
    expect(formatDuration(60)).toBe("1시간");
    expect(formatDuration(90)).toBe("1시간 30분");
  });
});

describe("suggestOrder 개선 기준", () => {
  it("1m 미만으로만 줄어드는 순서는 바꾸지 않는다 (좌표 오차 수준의 흔들림 방지)", () => {
    const at = (id: string, dLng: number): Place => ({ id, name: id, lat: 35, lng: 139 + dLng, stayMinutes: 30, order: 1 });
    // 경도 1e-6도 ≈ 0.09m — 가운데 둘을 바꾸면 약 0.2m 줄어든다
    const places = [at("s", 0), at("x", 2e-6), at("y", 1e-6), at("e", 3e-6)];
    expect(suggestOrder(places).places.map((p) => p.id)).toEqual(["s", "x", "y", "e"]);
  });
});

describe("날짜 표기", () => {
  it("루트 날짜는 2026.12.30, 일차 날짜는 12/30(수)", () => {
    expect(formatDate("2026-12-30")).toBe("2026.12.30");
    expect(formatShortDate("2026-12-30")).toBe("12/30(수)");
    expect(formatShortDate("2027-01-03")).toBe("1/3(일)");
  });
});
