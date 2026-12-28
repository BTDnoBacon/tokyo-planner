import { describe, it, expect } from "vitest";
import { encodePlanToHash, decodePlanFromHash, type SharedPlan } from "./share";
import type { DayPlan } from "./types";

const days: DayPlan[] = [
  {
    places: [
      { id: "a", name: "신주쿠역", lat: 35.6896, lng: 139.7006, stayMinutes: 60, order: 1, memo: "출발" },
      { id: "b", name: "센소지", lat: 35.7148, lng: 139.7967, stayMinutes: 90, order: 2 },
    ],
    transits: [{ fromId: "a", toId: "b", mode: "transit", minutes: 34 }],
  },
  {
    places: [{ id: "c", name: "도쿄타워", lat: 35.6586, lng: 139.7454, stayMinutes: 120, order: 1 }],
    transits: [],
  },
];

describe("plan URL 공유 인코딩", () => {
  it("예약·여유·완료·숙소 설정과 체류 0분을 공유 후 복원한다", async () => {
    const configured: DayPlan[] = [{ places: [
      { ...days[0].places[0], stayMinutes: 0, lodgingRole: "start", completed: true },
      { ...days[0].places[1], appointmentMinutes: 1470, bufferMinutes: 15 },
    ], transits: [] }];
    const decoded = await decodePlanFromHash(await encodePlanToHash({ days: configured, startHour: 9 }));
    expect(decoded!.days[0].places[0]).toMatchObject({ stayMinutes: 0, lodgingRole: "start", completed: true });
    expect(decoded!.days[0].places[1]).toMatchObject({ appointmentMinutes: 1470, bufferMinutes: 15 });
  });
  it("라운드트립: 장소·메모·transit(새 UUID로 재연결)·startHour·이름 보존", async () => {
    const plan: SharedPlan = { days, startHour: 10, name: "도쿄 2박3일" };
    const hash = await encodePlanToHash(plan);
    expect(hash.startsWith("#plan=")).toBe(true);
    expect(hash.length).toBeLessThan(1000);

    const decoded = await decodePlanFromHash(hash);
    expect(decoded).not.toBeNull();
    expect(decoded!.name).toBe("도쿄 2박3일");
    expect(decoded!.startHour).toBe(10);
    expect(decoded!.days).toHaveLength(2);

    const d0 = decoded!.days[0];
    expect(d0.places.map((p) => p.name)).toEqual(["신주쿠역", "센소지"]);
    expect(d0.places[0].memo).toBe("출발");
    expect(d0.places[1].memo).toBeUndefined();
    expect(d0.places[0].order).toBe(1);
    // transit이 새로 발급된 UUID로 올바르게 재연결됐는지
    expect(d0.transits).toHaveLength(1);
    expect(d0.transits[0].fromId).toBe(d0.places[0].id);
    expect(d0.transits[0].toId).toBe(d0.places[1].id);
    expect(d0.transits[0].mode).toBe("transit");
    expect(d0.transits[0].minutes).toBe(34);
    // UUID는 원본과 달라야 함 (충돌 방지)
    expect(d0.places[0].id).not.toBe("a");
  });

  it("잘못된 해시는 null (예외 없음)", async () => {
    expect(await decodePlanFromHash("#plan=%%%invalid")).toBeNull();
    expect(await decodePlanFromHash("#other=abc")).toBeNull();
    expect(await decodePlanFromHash("")).toBeNull();
  });

  it("깨진 페이로드(유효 base64지만 쓰레기)는 null", async () => {
    expect(await decodePlanFromHash("#plan=aGVsbG8")).toBeNull();
  });

  it("startHour 범위 클램프", async () => {
    const hash = await encodePlanToHash({ days, startHour: 99 });
    const decoded = await decodePlanFromHash(hash);
    expect(decoded!.startHour).toBe(23);
  });
});

describe("공유 링크의 예약·휴식 값 경계", () => {
  const one = (extra: Partial<DayPlan["places"][number]>): DayPlan[] => [{ places: [{ ...days[0].places[0], ...extra }], transits: [] }];
  const roundTrip = async (d: DayPlan[]) => (await decodePlanFromHash(await encodePlanToHash({ days: d, startHour: 9 })))!.days[0].places[0];

  it("예약은 다음 날 23:59(2879분)까지 받고 2880분부터는 버린다", async () => {
    expect((await roundTrip(one({ appointmentMinutes: 2879 }))).appointmentMinutes).toBe(2879);
    expect((await roundTrip(one({ appointmentMinutes: 2880 }))).appointmentMinutes).toBeUndefined();
  });

  it("방문 후 휴식은 60분까지 받고 61분부터는 버린다", async () => {
    expect((await roundTrip(one({ bufferMinutes: 60 }))).bufferMinutes).toBe(60);
    expect((await roundTrip(one({ bufferMinutes: 61 }))).bufferMinutes).toBeUndefined();
  });

  it("일차 이름을 공유하고, 경로 단계는 링크에 넣지 않는다", async () => {
    const named: DayPlan[] = [
      { ...days[0], name: "아사쿠사", transits: [{ ...days[0].transits[0], steps: [{ type: "train", lineName: "긴자선", minutes: 20 }], stepsSignature: "s" }] },
      days[1],
    ];
    const decoded = await decodePlanFromHash(await encodePlanToHash({ days: named, startHour: 9 }));
    expect(decoded!.days.map((d) => d.name)).toEqual(["아사쿠사", undefined]);
    expect(decoded!.days[0].transits[0].steps).toBeUndefined();
    expect(decoded!.days[0].transits[0].stepsSignature).toBeUndefined();
  });

  it("예전(v1) 링크도 이름 없이 열린다", async () => {
    const v1 = { v: 1, h: 9, d: [{ p: [["센소지", 35.7148, 139.7967, 90]], t: [] }] };
    const bytes = new TextEncoder().encode(JSON.stringify(v1));
    const deflated = new Uint8Array(await new Response(
      new Response(bytes).body!.pipeThrough(new CompressionStream("deflate-raw"))
    ).arrayBuffer());
    let bin = "";
    deflated.forEach((b) => (bin += String.fromCharCode(b)));
    const hash = "#plan=" + btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
    const decoded = await decodePlanFromHash(hash);
    expect(decoded!.days[0].places[0].name).toBe("센소지");
    expect(decoded!.days[0].name).toBeUndefined();
  });

  it("링크로 받은 일차 이름은 앞뒤 공백을 지우고, 공백뿐이면 이름 없음", async () => {
    const decoded = await decodePlanFromHash(await encodePlanToHash({
      days: [{ ...days[0], name: "  아사쿠사 " }, { ...days[1], name: "   " }], startHour: 9,
    }));
    expect(decoded!.days.map((d) => d.name)).toEqual(["아사쿠사", undefined]);
  });
});
