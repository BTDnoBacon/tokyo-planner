import { describe, expect, it } from "vitest";
import { buildSchedule, scheduledSegments, nextScheduledCalculation, failedSignature, segmentSignature } from "./schedule";
import type { Place, Transit } from "./types";

const places: Place[] = [
  { id: "a", name: "공원", lat: 35.68, lng: 139.70, stayMinutes: 90, order: 1 },
  { id: "b", name: "식당", lat: 35.71, lng: 139.79, stayMinutes: 60, order: 2 },
  { id: "c", name: "전망대", lat: 35.72, lng: 139.81, stayMinutes: 30, order: 3 },
];
const ride = [{ type: "train" as const, lineName: "R1선", minutes: 10 }];
const transits: Transit[] = [
  { fromId: "a", toId: "b", mode: "transit", minutes: 31, steps: ride },
  { fromId: "b", toId: "c", mode: "transit", minutes: 17, steps: ride },
];
const date = "2026-09-01";

describe("일정의 실제 출발 시각", () => {
  it("9시 시작·90분 관광 후 첫 이동은 10:30, 다음 이동은 12:01", () => {
    const schedule = buildSchedule(places, transits, 9);
    expect(schedule.blocks.filter((b) => b.type === "transit").map((b) => b.start))
      .toEqual([630, 721]);
    expect(schedule.end).toBe(768);
    expect(scheduledSegments(places, transits, 9, date).map((s) => s.departureMinutes))
      .toEqual([630, 721]);
  });

  it("자정을 지나도 다음 구간의 날짜 정보를 잃지 않는다", () => {
    expect(scheduledSegments(places, transits, 23, date).map((s) => s.departureMinutes))
      .toEqual([1470, 1561]);
  });

  it("복원 시 저장된 경로·수동 시간은 유지한다", () => {
    const previous = new Map<string, string>();
    expect(nextScheduledCalculation(scheduledSegments(places, transits, 9, date), previous))
      .toBeUndefined();
  });

  it("체류 변경 후 앞 구간 결과를 반영한 시각으로 뒤 구간을 계산한다", () => {
    const previous = new Map<string, string>();
    nextScheduledCalculation(scheduledSegments(places, transits, 9, date), previous);
    const changed = places.map((p, i) => i === 0 ? { ...p, stayMinutes: 120 } : p);
    const first = nextScheduledCalculation(scheduledSegments(changed, transits, 9, date), previous)!;
    expect(first.from.id).toBe("a");
    expect(first.departureMinutes).toBe(660);
    previous.set(first.key, first.signature);
    const updated = transits.map((t, i) => i === 0 ? { ...t, minutes: 45 } : t);
    const second = nextScheduledCalculation(scheduledSegments(changed, updated, 9, date), previous)!;
    expect(second.from.id).toBe("b");
    expect(second.departureMinutes).toBe(765);
    previous.set(second.key, second.signature);
    expect(nextScheduledCalculation(scheduledSegments(changed, updated, 9, date), previous))
      .toBeUndefined();
  });

  it("수동 이동 시간은 덮어쓰지 않고 뒤 전철만 갱신한다", () => {
    const previous = new Map<string, string>();
    nextScheduledCalculation(scheduledSegments(places, transits, 9, date), previous);
    const changed = transits.map((t, i) => i === 0 ? { ...t, minutes: 50 } : t);
    const next = nextScheduledCalculation(scheduledSegments(places, changed, 9, date), previous)!;
    expect(next.from.id).toBe("b");
    expect(next.departureMinutes).toBe(740);
  });

  it("날짜·시작 시각 변경은 전철을 갱신하고 도보 시간은 유지한다", () => {
    for (const [hour, travelDate] of [[10, date], [9, "2026-09-06"]] as const) {
      const previous = new Map<string, string>();
      const walking: Transit[] = [{ ...transits[0], mode: "walk" }, transits[1]];
      nextScheduledCalculation(scheduledSegments(places, walking, 9, date), previous);
      const next = nextScheduledCalculation(scheduledSegments(places, walking, hour, travelDate), previous)!;
      expect(next.from.id).toBe("b");
    }
  });

  it("빈 앞 구간을 먼저 계산하고 기존 뒤 구간의 출발 변경도 감지한다", () => {
    const previous = new Map<string, string>();
    const first = nextScheduledCalculation(scheduledSegments(places, [transits[1]], 9, date), previous)!;
    expect(first.from.id).toBe("a");
    previous.set(first.key, first.signature);
    const next = nextScheduledCalculation(scheduledSegments(places, transits, 9, date), previous)!;
    expect(next.from.id).toBe("b");
    expect(next.departureMinutes).toBe(721);
  });

  it("장소 재정렬 시 새 인접 구간부터 계산한다", () => {
    const previous = new Map<string, string>();
    nextScheduledCalculation(scheduledSegments(places, transits, 9, date), previous);
    const next = nextScheduledCalculation(
      scheduledSegments([places[1], places[0], places[2]], transits, 9, date), previous,
    )!;
    expect([next.from.id, next.to.id, next.departureMinutes]).toEqual(["b", "a", 600]);
  });

  it("계산에 실패한 구간은 같은 조건에서 다시 고르지 않고 다음 빈 구간으로 넘어간다", () => {
    const previous = new Map<string, string>();
    const first = nextScheduledCalculation(scheduledSegments(places, [], 9, date), previous)!;
    expect(first.key).toBe("a-b");
    previous.set(first.key, failedSignature(first.signature));
    const next = nextScheduledCalculation(scheduledSegments(places, [], 9, date), previous)!;
    expect(next.key).toBe("b-c");
  });

  it("실패한 구간도 출발 조건이 바뀌면 다시 계산한다", () => {
    const previous = new Map<string, string>();
    const first = nextScheduledCalculation(scheduledSegments(places, [], 9, date), previous)!;
    previous.set(first.key, failedSignature(first.signature));
    expect(nextScheduledCalculation(scheduledSegments(places, [], 10, date), previous)!.key).toBe("a-b");
  });

  it("도보 구간도 기준 시각을 따라가 — 나중에 전철로 바꾼 직후 다시 계산하지 않는다", () => {
    const previous = new Map<string, string>();
    const walking: Transit[] = [{ ...transits[0], mode: "walk" }, transits[1]];
    nextScheduledCalculation(scheduledSegments(places, walking, 9, date), previous);
    nextScheduledCalculation(scheduledSegments(places, walking, 10, date), previous);
    // 10시 기준으로 사용자가 직접 전철 경로를 고른 상태
    const picked = nextScheduledCalculation(scheduledSegments(places, transits, 10, date), previous);
    expect(picked?.key).not.toBe("a-b");
  });

  it("성공 기록만 남고 이동 정보가 사라진 구간은 실패 기록과 달리 다시 계산한다", () => {
    const previous = new Map<string, string>();
    const first = nextScheduledCalculation(scheduledSegments(places, [], 9, date), previous)!;
    previous.set(first.key, first.signature);
    expect(nextScheduledCalculation(scheduledSegments(places, [], 9, date), previous)!.key).toBe("a-b");
  });

  it("경로 단계가 없는 전철 구간(공유 링크·예전 데이터)은 복원 직후 다시 계산한다", () => {
    const previous = new Map<string, string>();
    const bare: Transit[] = [{ ...transits[0], steps: undefined }, transits[1]];
    expect(nextScheduledCalculation(scheduledSegments(places, bare, 9, date), previous)!.key).toBe("a-b");
  });

  it("다시 계산하다 실패한 전철 구간은 같은 조건에서 다시 고르지 않는다", () => {
    const previous = new Map<string, string>();
    const bare: Transit[] = [{ ...transits[0], steps: undefined }, { ...transits[1], steps: undefined }];
    const first = nextScheduledCalculation(scheduledSegments(places, bare, 9, date), previous)!;
    previous.set(first.key, failedSignature(first.signature));
    expect(nextScheduledCalculation(scheduledSegments(places, bare, 9, date), previous)!.key).toBe("b-c");
  });

  it("구간 서명은 scheduledSegments와 segmentSignature가 같은 값을 낸다", () => {
    const [first] = scheduledSegments(places, transits, 9, date);
    expect(segmentSignature(630, date, places[0], places[1])).toBe(first.signature);
  });
});
