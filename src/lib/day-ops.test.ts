import { describe, expect, it } from "vitest";
import { movePlace, removePlaceFromDay, renameDay, reorderDays } from "./day-ops";
import type { DayPlan, Place } from "./types";

const place = (id: string, order: number, extra: Partial<Place> = {}): Place =>
  ({ id, name: id, lat: 35, lng: 139, stayMinutes: 60, order, ...extra });

const days = (): DayPlan[] => [
  {
    places: [place("a", 1), place("b", 2), place("c", 3)],
    transits: [
      { fromId: "a", toId: "b", mode: "transit", minutes: 10 },
      { fromId: "b", toId: "c", mode: "walk", minutes: 5 },
    ],
  },
  { places: [place("x", 1), place("y", 2)], transits: [{ fromId: "x", toId: "y", mode: "walk", minutes: 7 }] },
];

const ids = (day: DayPlan) => day.places.map((p) => `${p.id}${p.order}`).join(" ");

describe("removePlaceFromDay", () => {
  it("장소와 연결 구간을 지우고 순서를 다시 매기되 일차 이름은 남긴다", () => {
    const day = removePlaceFromDay({ ...days()[0], name: "신주쿠" }, "b");
    expect(ids(day)).toBe("a1 c2");
    expect(day.transits).toEqual([]);
    expect(day.name).toBe("신주쿠");
  });
});

describe("movePlace", () => {
  it("다른 일차의 지정 위치로 옮기고 원래 일차의 연결 구간을 지운다", () => {
    const next = movePlace(days(), "b", 1, 1);
    expect(ids(next[0])).toBe("a1 c2");
    expect(next[0].transits).toEqual([]);
    expect(ids(next[1])).toBe("x1 b2 y3");
    expect(next[1].transits).toEqual([{ fromId: "x", toId: "y", mode: "walk", minutes: 7 }]);
  });

  it("옮겨도 양쪽 일차 이름은 남는다", () => {
    const named = days().map((d, i) => ({ ...d, name: `이름${i}` }));
    expect(movePlace(named, "b", 1, 0).map((d) => d.name)).toEqual(["이름0", "이름1"]);
  });

  it("같은 일차 안에서는 순서만 바꾸고 구간 기록은 남긴다", () => {
    const next = movePlace(days(), "c", 0, 0);
    expect(ids(next[0])).toBe("c1 a2 b3");
    expect(next[0].transits).toHaveLength(2);
  });

  it("위치는 시작 숙소 뒤·끝 숙소 앞으로 맞춘다", () => {
    const withLodging: DayPlan[] = [
      days()[0],
      { places: [place("h", 1, { lodgingRole: "start" }), place("x", 2), place("h2", 3, { lodgingRole: "end" })], transits: [] },
    ];
    expect(ids(movePlace(withLodging, "a", 1, 0)[1])).toBe("h1 a2 x3 h24");
    expect(ids(movePlace(withLodging, "a", 1, 99)[1])).toBe("h1 x2 a3 h24");
  });

  it("숙소 장소와 없는 장소·없는 일차는 옮기지 않는다", () => {
    const withLodging: DayPlan[] = [{ places: [place("h", 1, { lodgingRole: "start" }), place("a", 2)], transits: [] }, days()[1]];
    expect(movePlace(withLodging, "h", 1, 0)).toBe(withLodging);
    const base = days();
    expect(movePlace(base, "zzz", 1, 0)).toBe(base);
    expect(movePlace(base, "a", 5, 0)).toBe(base);
  });
});

describe("reorderDays", () => {
  it("일차 순서를 바꾸고 활성 일차는 같은 일차를 따라간다", () => {
    const three = [...days(), { places: [place("z", 1)], transits: [] }];
    const moved = reorderDays(three, 0, 0, 2);
    expect(moved.days.map((d) => d.places[0].id)).toEqual(["x", "z", "a"]);
    expect(moved.activeDayIndex).toBe(2);
    expect(reorderDays(three, 1, 0, 2).activeDayIndex).toBe(0);
    expect(reorderDays(three, 2, 0, 1).activeDayIndex).toBe(2);
  });

  it("범위 밖이나 같은 자리는 그대로", () => {
    const base = days();
    expect(reorderDays(base, 0, 0, 0).days).toBe(base);
    expect(reorderDays(base, 0, 0, 7).days).toBe(base);
  });
});

describe("renameDay", () => {
  it("앞뒤 공백을 지우고, 비우면 이름을 없앤다", () => {
    expect(renameDay(days(), 1, "  아사쿠사  ")[1].name).toBe("아사쿠사");
    const named = renameDay(days(), 0, "신주쿠");
    expect("name" in renameDay(named, 0, "   ")[0]).toBe(false);
  });
});
