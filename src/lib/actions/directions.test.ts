import { afterEach, describe, expect, it, vi } from "vitest";

// 별칭 설정 없이 서버 액션을 검증하며 실제 엔진·외부 API는 호출하지 않는다.
vi.mock("@/lib/engine-server", () => ({
  computeTransitRoute: vi.fn(), computeTransitOptions: vi.fn(), computeTransitDepartures: vi.fn(),
}));
import { fetchDirections } from "./directions";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("택시 출발 시각", () => {
  it.each([
    [10.5, "2026-09-01T01:30:00.000Z"],
    [24.5, "2026-09-01T15:30:00.000Z"],
  ])("여행 날짜의 일본 시각 %s시를 분·자정 넘김까지 유지한다", async (hour, expected) => {
    vi.stubEnv("GOOGLE_DIRECTIONS_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ routes: [{ duration: "600s" }] })));
    vi.stubGlobal("fetch", fetchMock);
    const result = await fetchDirections(35.68, 139.70, 35.71, 139.79, "driving", hour, "2026-09-01");
    expect(result).toEqual({ ok: true, data: { durationMinutes: 10 } });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).departureTime).toBe(expected);
  });
});
