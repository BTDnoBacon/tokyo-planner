import { describe, expect, it } from "vitest";
import { TRIPS, getTrip, tripToDays, type CuratedTrip } from "./trips";

const SAMPLE: CuratedTrip = {
  slug: "sample",
  title: "샘플",
  summary: "요약",
  kind: "recommended",
  tags: [],
  startHour: 9,
  days: [
    {
      name: "아사쿠사",
      places: [
        { name: "센소지", lat: 35.7148, lng: 139.7967, stayMinutes: 60, note: "아침 일찍" },
        { name: "스카이트리", lat: 35.7101, lng: 139.8107, stayMinutes: 90, mode: "transit" },
      ],
    },
  ],
};

describe("tripToDays", () => {
  it("장소 이름·좌표·체류·메모와 일차 이름을 옮기고 순서를 1부터 매긴다", () => {
    const [day] = tripToDays(SAMPLE);
    expect(day.name).toBe("아사쿠사");
    expect(day.transits).toEqual([]);
    expect(day.places.map((p) => [p.name, p.lat, p.lng, p.stayMinutes, p.memo, p.order])).toEqual([
      ["센소지", 35.7148, 139.7967, 60, "아침 일찍", 1],
      ["스카이트리", 35.7101, 139.8107, 90, undefined, 2],
    ]);
    expect(new Set(day.places.map((p) => p.id)).size).toBe(2);
  });

  it("메모가 없으면 memo 필드를 만들지 않는다", () => {
    const [day] = tripToDays(SAMPLE);
    expect("memo" in day.places[1]).toBe(false);
  });
});

describe("여행기 콘텐츠", () => {
  it("slug가 겹치지 않고 getTrip으로 찾을 수 있다", () => {
    const slugs = TRIPS.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(getTrip(slug)?.slug).toBe(slug);
    expect(getTrip("없는-여행")).toBeUndefined();
    expect(getTrip("first")).toBeUndefined(); // 앞부분만 맞으면 안 된다
  });

  it.each(TRIPS.map((t) => [t.slug, t] as const))("%s: 장소가 도쿄권 안이고 일차마다 둘 이상", (_slug, trip) => {
    expect(trip.days.length).toBeGreaterThan(0);
    expect(trip.startHour).toBeGreaterThanOrEqual(0);
    expect(trip.startHour).toBeLessThanOrEqual(23);
    for (const day of trip.days) {
      expect(day.places.length).toBeGreaterThanOrEqual(2);
      for (const p of day.places) {
        expect(p.lat).toBeGreaterThan(35.4);
        expect(p.lat).toBeLessThan(35.95);
        expect(p.lng).toBeGreaterThan(139.3);
        expect(p.lng).toBeLessThan(140.0);
        expect(p.stayMinutes).toBeGreaterThan(0);
      }
    }
  });
});
