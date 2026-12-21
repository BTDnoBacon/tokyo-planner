import { describe, expect, it } from "vitest";
import { engineSecsToMinutes, summarizeSegment } from "./segment-summary";
import { PROVISIONAL_TRANSIT_MINUTES } from "./schedule";
import type { TransitStep } from "./types";

const walk = (minutes: number): TransitStep => ({ type: "walk", lineName: "도보", minutes });
const train = (lineName: string, minutes: number): TransitStep => ({ type: "train", lineName, minutes });

describe("summarizeSegment", () => {
  it("계산 전 구간은 임시 시간 — 일정 계산과 같은 값", () => {
    expect(summarizeSegment(undefined, null)).toEqual({
      mode: "walk",
      minutes: PROVISIONAL_TRANSIT_MINUTES,
      provisional: true,
      lines: [],
    });
    expect(PROVISIONAL_TRANSIT_MINUTES).toBe(15);
  });

  it("전철 구간은 탄 노선을 순서대로", () => {
    const s = summarizeSegment(
      { fromId: "a", toId: "b", mode: "transit", minutes: 41 },
      [walk(8), train("JR 주오·소부 완행선", 15), walk(3), train("쓰쿠바 익스프레스", 6)]
    );
    expect(s).toEqual({ mode: "transit", minutes: 41, provisional: false, lines: ["JR 주오·소부 완행선", "쓰쿠바 익스프레스"] });
  });

  it("같은 노선이 연달아 나오면 한 번만", () => {
    const s = summarizeSegment({ fromId: "a", toId: "b", mode: "transit", minutes: 20 }, [
      train("긴자선", 5),
      train("긴자선", 6),
    ]);
    expect(s.lines).toEqual(["긴자선"]);
  });
});

describe("engineSecsToMinutes", () => {
  it("자정 출발 — 엔진의 전날 24시+ 값을 일정의 같은 날 시각으로", () => {
    // 0:00 출발이면 엔진은 전날 서비스일 24:01(86460초)로 돌려준다
    expect(engineSecsToMinutes(0, 86460)).toBe(1);
  });

  it("03:59 출발은 전날 서비스일, 04:00 출발은 당일 서비스일 기준", () => {
    expect(engineSecsToMinutes(239, 86400 + 239 * 60 + 300)).toBe(244);
    expect(engineSecsToMinutes(240, 240 * 60 + 300)).toBe(245);
  });

  it("저녁 출발은 그대로", () => {
    expect(engineSecsToMinutes(1380, 83220)).toBe(1387);
  });

  it("일정이 자정을 넘은 뒤(다음 날 01:00) 출발은 다음 날 분으로", () => {
    expect(engineSecsToMinutes(1500, 90000 + 600)).toBe(1510);
  });

  it("이틀째 04시 이후(1700분 = +1일 04:20) 출발은 다음 날 서비스일 기준", () => {
    // 다음 날 서비스일의 04:30(16200초)
    expect(engineSecsToMinutes(1700, 16200)).toBe(1710);
  });

  it("남는 초는 내림 (도보가 섞인 엔진 값)", () => {
    expect(engineSecsToMinutes(1380, 83220 + 59)).toBe(1387);
  });
});
