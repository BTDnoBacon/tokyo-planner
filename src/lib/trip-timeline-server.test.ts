import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { computeTripSegment } from "./trip-timeline-server";
import { engineSecsToMinutes } from "./segment-summary";
import type { Place } from "./types";

const hasBin = existsSync(join(process.cwd(), "data/engine/tokyo-rail.bin"));
const place = (lat: number, lng: number): Place => ({ id: `${lat}`, name: "", lat, lng, stayMinutes: 60, order: 1 });
const SHINJUKU = place(35.6896, 139.7006);
const TOKYO = place(35.6812, 139.7671);

describe.skipIf(!hasBin)("computeTripSegment (실데이터)", () => {
  it("전철은 구간 출발 시각(분)에 맞춘 열차를 탄다", async () => {
    const result = await computeTripSegment("transit", SHINJUKU, TOKYO, 9 * 60, "2026-12-30");
    expect(result?.mode).toBe("transit");
    const train = result!.steps!.find((s) => s.type === "train")!;
    const depart = engineSecsToMinutes(9 * 60, train.departSecs!);
    expect(depart).toBeGreaterThanOrEqual(9 * 60);
    expect(depart).toBeLessThan(9 * 60 + 30);
  });

  it("여행 날짜를 엔진에 넘긴다 — 시간표 밖 날짜면 실패(null)", async () => {
    expect(await computeTripSegment("transit", SHINJUKU, TOKYO, 9 * 60, "2000-01-05")).toBeNull();
  });

  it("도보는 거리 근사", async () => {
    expect(await computeTripSegment("walk", SHINJUKU, TOKYO, 9 * 60)).toMatchObject({ mode: "walk" });
  });
});
