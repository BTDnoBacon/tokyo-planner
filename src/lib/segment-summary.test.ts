import { describe, expect, it } from "vitest";
import { engineSecsToMinutes, transitGuide } from "./segment-summary";
import { PROVISIONAL_TRANSIT_MINUTES } from "./schedule";
import type { Transit, TransitStep } from "./types";

const walk = (minutes: number): TransitStep => ({ type: "walk", lineName: "도보", minutes });

const SIG = "sig-10:30";
const timedTrain = (lineName: string, minutes: number, departSecs: number, extra: Partial<TransitStep> = {}): TransitStep =>
  ({ type: "train", lineName, minutes, departSecs, arriveSecs: departSecs + minutes * 60, ...extra });
const transitOf = (steps: TransitStep[] | undefined, minutes = 30, stepsSignature: string | undefined = SIG): Transit =>
  ({ fromId: "a", toId: "b", mode: "transit", minutes, steps, stepsSignature });

describe("transitGuide", () => {
  it("계산 전 구간은 임시 한 줄 — 일정 계산과 같은 임시 시간", () => {
    expect(transitGuide(undefined, 630, SIG)).toEqual([
      { kind: "mode", mode: "transit", minutes: PROVISIONAL_TRANSIT_MINUTES, provisional: true },
    ]);
    expect(PROVISIONAL_TRANSIT_MINUTES).toBe(15);
  });

  it("도보·택시 구간은 모드 이름 한 줄", () => {
    expect(transitGuide({ fromId: "a", toId: "b", mode: "walk", minutes: 12 }, 630, SIG))
      .toEqual([{ kind: "mode", mode: "walk", minutes: 12, provisional: false }]);
    expect(transitGuide({ fromId: "a", toId: "b", mode: "taxi", minutes: 9 }, 630, SIG))
      .toEqual([{ kind: "mode", mode: "taxi", minutes: 9, provisional: false }]);
  });

  it("단계가 없는 전철 구간도 모드 이름을 쓴 한 줄 (분만 보이는 줄 금지)", () => {
    expect(transitGuide(transitOf(undefined, 21), 630, SIG))
      .toEqual([{ kind: "mode", mode: "transit", minutes: 21, provisional: false }]);
  });

  it("한 번 타는 경로 — 승차 한 줄에 앞뒤 도보를 붙이고 출발 시각을 보인다", () => {
    const rows = transitGuide(transitOf([
      walk(6), timedTrain("JR 야마노테선", 7, 10 * 3600 + 36 * 60, { fromStation: "신주쿠", toStation: "시부야", color: "#80C241" }), walk(8),
    ]), 630, SIG);
    expect(rows).toEqual([{
      kind: "ride", line: "JR 야마노테선", color: "#80C241", from: "신주쿠", to: "시부야",
      minutes: 7, departMinutes: 636, walkBefore: 6, walkAfter: 8,
    }]);
  });

  it("두 번 갈아타면 승차 줄 셋, 환승 도보는 다음 승차 줄 앞에", () => {
    const rows = transitGuide(transitOf([
      timedTrain("긴자선", 5, 37800), walk(3), timedTrain("한조몬선", 6, 38400), timedTrain("덴엔토시선", 9, 38900),
    ]), 630, SIG);
    expect(rows.map((r) => r.kind === "ride" && [r.line, r.walkBefore, r.walkAfter])).toEqual([
      ["긴자선", undefined, undefined], ["한조몬선", 3, undefined], ["덴엔토시선", undefined, undefined],
    ]);
  });

  it("지금 일정과 다른 조건으로 계산된 단계는 시각 없이 역·노선만", () => {
    const rows = transitGuide(transitOf([timedTrain("긴자선", 5, 37800)], 30, "sig-old"), 630, SIG);
    expect(rows[0]).toMatchObject({ kind: "ride", line: "긴자선" });
    expect(rows[0].kind === "ride" && rows[0].departMinutes).toBeUndefined();
  });

  it("서명이 없는(수동 입력 뒤) 단계도 시각을 숨긴다", () => {
    const manual: Transit = { fromId: "a", toId: "b", mode: "transit", minutes: 30, steps: [timedTrain("긴자선", 5, 37800)] };
    const rows = transitGuide(manual, 630, SIG);
    expect(rows[0].kind === "ride" && rows[0].departMinutes).toBeUndefined();
  });

  it("01:00 출발 구간의 열차 시각은 엔진의 전날 25시대를 같은 날 01시대로", () => {
    const rows = transitGuide(transitOf([timedTrain("긴자선", 5, 25 * 3600 + 10 * 60)]), 60, SIG);
    expect(rows[0].kind === "ride" && rows[0].departMinutes).toBe(70);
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
