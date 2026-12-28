import { describe, it, expect } from "vitest";
import { buildTimetable, type GtfsInput } from "../../../scripts/gtfs/transform";
import { route as raptor } from "./raptor";
import { nearbyPlatforms, journeyToResult } from "./geo";
import { planTransit } from "./plan";
import type { ServiceCalendar, RouteMeta } from "./types";

const WEEKDAY: ServiceCalendar = {
  id: "Weekday", weekdays: 0b0011111, startDate: 20260824, endDate: 20270824,
  addedDates: [], removedDates: [],
};
const meta = (id: string): RouteMeta => ({
  id, agencyId: "Ag", shortName: id, longName: `${id}선`, nameKo: "", nameEn: "", type: 2, color: "FF0000", textColor: "FFFFFF",
});
const stop = (id: string, lat: number, lon = 139.0) => ({
  id, name: id, nameKo: `${id}역`, nameEn: id, lat, lon, isStation: false, parentId: "",
});
const h = (hh: number, mm = 0) => hh * 3600 + mm * 60;

// A(35.0) — B(35.1) — C(35.2), 위도 0.1도 ≈ 11km 간격
const input: GtfsInput = {
  stops: [stop("A", 35.0), stop("B", 35.1), stop("C", 35.2)],
  routes: [meta("R1")],
  trips: [
    {
      id: "t1", routeId: "R1", serviceId: "Weekday", headsign: "C행",
      stopTimes: [0, 0, h(9), h(9), 1, 1, h(9, 10), h(9, 11), 2, 2, h(9, 20), h(9, 20)],
    },
  ],
  continuations: [],
  services: [WEEKDAY],
};
const tt = buildTimetable(input);

describe("분 단위 출발 시각의 엔진 전달", () => {
  it("다음 날 아침 출발은 다음 서비스일의 열차를 찾는다", () => {
    const result = planTransit(tt, 35.0, 139.0, 35.2, 139.0, 32 + 59 / 60, "2026-09-01");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.durationMinutes).toBe(21);
  });
  it("08:59에는 09:00 열차를 타고, 09:01에는 놓친다", () => {
    const before = planTransit(tt, 35.0, 139.0, 35.2, 139.0, 8 + 59 / 60, "2026-09-01");
    expect(before.ok).toBe(true);
    if (before.ok) {
      expect(before.data.durationMinutes).toBe(21);
      expect(before.data.startSecs).toBe(h(8, 59));
    }
    expect(planTransit(tt, 35.0, 139.0, 35.2, 139.0, 9 + 1 / 60, "2026-09-01").ok)
      .toBe(false);
  });
  it("열차 대기를 포함한 소요시간은 초 단위를 올림한다 (08:59:40 출발 → 20분 20초 → 21분)", () => {
    const r = planTransit(tt, 35.0, 139.0, 35.2, 139.0, 8 + 59 / 60 + 40 / 3600, "2026-09-01");
    expect(r.ok && r.data.durationMinutes).toBe(21);
  });
});

describe("심야 출발의 서비스일 (04시 경계)", () => {
  // 화요일 서비스일의 27:30(= 수요일 03:30) 막차
  const late = buildTimetable({
    ...input,
    trips: [{
      id: "n1", routeId: "R1", serviceId: "Weekday", headsign: "C행",
      stopTimes: [0, 0, h(27, 30), h(27, 30), 2, 2, h(27, 50), h(27, 50)],
    }],
  });
  it("수요일 03:20 출발은 화요일 서비스일의 27:30 열차를 탄다", () => {
    const r = planTransit(late, 35.0, 139.0, 35.2, 139.0, 3 + 20 / 60, "2026-09-02");
    expect(r.ok && r.data.durationMinutes).toBe(30);
  });
  it("심야 열차 단계 시각은 서비스일 기준 24시 이상 값 그대로", () => {
    const r = planTransit(late, 35.0, 139.0, 35.2, 139.0, 3 + 20 / 60, "2026-09-02");
    const ride = r.ok ? r.data.steps.find((s) => s.type === "train") : undefined;
    expect(ride?.departSecs).toBe(h(27, 30));
    expect(ride?.arriveSecs).toBe(h(27, 50));
  });
  it("수요일 04:00 출발은 수요일 서비스일 — 그날 밤 27:30 열차까지 기다린다", () => {
    const r = planTransit(late, 35.0, 139.0, 35.2, 139.0, 4, "2026-09-02");
    expect(r.ok && r.data.durationMinutes).toBe(23 * 60 + 50);
  });
});

describe("nearbyPlatforms", () => {
  it("반경 1km 내 플랫폼을 도보 시간과 함께 반환", () => {
    // A역(35.0, 139.0)에서 300m쯤 떨어진 지점
    const near = nearbyPlatforms(tt, 35.0027, 139.0);
    expect(near).toHaveLength(1);
    expect(near[0].stop).toBe(0);
    expect(near[0].walkSecs).toBeGreaterThan(200); // ~300m × 1.3 / 1.33m/s ≈ 290s
    expect(near[0].walkSecs).toBeLessThan(400);
  });

  it("1km 밖 3km 안이면 최근접 1개만", () => {
    const near = nearbyPlatforms(tt, 35.018, 139.0); // A에서 약 2km
    expect(near).toHaveLength(1);
    expect(near[0].stop).toBe(0);
  });

  it("3km 밖이면 빈 배열", () => {
    expect(nearbyPlatforms(tt, 35.05, 139.0)).toHaveLength(0);
  });
});

describe("journeyToResult", () => {
  const journeys = raptor(tt, {
    sources: [{ stop: 0, offsetSecs: 0 }],
    targets: [{ stop: 2, offsetSecs: 0 }],
    departureSecs: h(8, 50),
    date: 20260901,
  });
  const result = journeyToResult(tt, journeys[0], 120, 180);

  it("접근/이탈 도보 + 열차 leg를 TransitStep으로 변환", () => {
    expect(result.steps).toHaveLength(3);
    expect(result.steps[0]).toMatchObject({ type: "walk", lineName: "도보", minutes: 2 });
    expect(result.steps[1].type).toBe("train");
    expect(result.steps[1].lineName).toBe("R1선");
    expect(result.steps[1].fromStation).toBe("A역");
    expect(result.steps[1].toStation).toBe("C역");
    expect(result.steps[1].minutes).toBe(20);
    expect(result.steps[1].color).toBe("#FF0000");
    expect(result.steps[2]).toMatchObject({ type: "walk", lineName: "도보", minutes: 3 });
  });

  it("단계마다 엔진 시각을 담는다 — 접근 도보는 출발부터, 승차는 열차 시각, 이탈 도보는 도착까지", () => {
    expect(result.steps[0].departSecs).toBe(result.startSecs);
    expect(result.steps[0].arriveSecs).toBe(result.startSecs + 120);
    expect(result.steps[1].departSecs).toBe(h(9));
    expect(result.steps[1].arriveSecs).toBe(h(9, 20));
    expect(result.steps[2].departSecs).toBe(result.endSecs - 180);
    expect(result.steps[2].arriveSecs).toBe(result.endSecs);
  });

  it("정차역 좌표 폴리라인 (중간 정차역 포함, shapes 없음 → 직선 폴백)", () => {
    expect(result.paths).toHaveLength(1);
    expect(result.paths[0].kind).toBe("rail");
    expect(result.paths[0].points).toHaveLength(3); // A, B, C
    expect(result.paths[0].color).toBe("#FF0000");
  });

  it("endpoints 전달 시 접근/이탈 도보 점선 경로 추가 (30m 미만은 생략)", () => {
    // 출발지: A역에서 ~550m, 도착지: C역에서 ~5m (점선 생략 기대)
    const r = journeyToResult(tt, journeys[0], 300, 0, {
      originLat: 35.005, originLng: 139.0, destLat: 35.20004, destLng: 139.0,
    });
    const walks = r.paths.filter((p) => p.kind === "walk");
    expect(walks).toHaveLength(1); // 접근만
    expect(walks[0].points[0]).toEqual({ lat: 35.005, lng: 139.0 });
    expect(walks[0].points[1].lat).toBeCloseTo(35.0, 5); // A역
    // rail 경로는 그대로 유지
    expect(r.paths.filter((p) => p.kind === "rail")).toHaveLength(1);
  });

  it("선형(shapes)이 있으면 승차~하차 구간을 실선형으로", () => {
    const shaped: GtfsInput = {
      ...input,
      trips: [{ ...input.trips[0], shapeId: "S", stopDists: [0, 11, 22] }],
      shapes: new Map([
        ["S", [
          35.0, 139.0, 0,
          35.05, 139.02, 5.6, // 곡선점 (~1.8km 이탈 — 유지)
          35.1, 139.0, 11,
          35.2, 139.0, 22,
        ]],
      ]),
    };
    const stt = buildTimetable(shaped);
    const js = raptor(stt, {
      sources: [{ stop: 0, offsetSecs: 0 }],
      targets: [{ stop: 2, offsetSecs: 0 }],
      departureSecs: h(8, 50),
      date: 20260901,
    });
    const r = journeyToResult(stt, js[0], 0, 0);
    const rail = r.paths.find((p) => p.kind === "rail")!;
    expect(rail.points).toHaveLength(4); // A, 곡선점, B, C
    expect(rail.points[1].lng).toBeCloseTo(139.02, 4);
  });

  it("이동 시간 = 접근 도보 + 승차구간 (이탈 도보는 arrivalSecs에 이미 포함 — 이중 계산 금지)", () => {
    // 이 픽스처의 journey는 target offset 0으로 생성 → 120s + 20분 = 22분.
    // (프로덕션에서는 raptor가 이탈 도보를 arrivalSecs에 더해 반환한다)
    expect(result.durationMinutes).toBe(22);
    expect(result.endSecs).toBe(h(9, 20));
  });

  it("환승 도보 단계도 엔진 시각을 담는다", () => {
    const ride = journeys[0].legs[0];
    const r = journeyToResult(tt, {
      ...journeys[0],
      legs: [ride, { kind: "walk", fromStop: 2, toStop: 1, departureSecs: h(9, 20), arrivalSecs: h(9, 26) }],
    }, 0, 0);
    const walk = r.steps.find((s) => s.type === "walk")!;
    expect([walk.departSecs, walk.arriveSecs]).toEqual([h(9, 20), h(9, 26)]);
  });

  it("60초 이하의 도보는 step 생략", () => {
    const r = journeyToResult(tt, journeys[0], 30, 0);
    expect(r.steps.every((s) => s.type === "train")).toBe(true);
  });
});
