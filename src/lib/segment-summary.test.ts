import { describe, expect, it } from "vitest";
import { summarizeSegment } from "./segment-summary";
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
