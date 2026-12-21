import { describe, expect, it } from "vitest";
import { serviceDayOffset } from "./service-day";

describe("serviceDayOffset", () => {
  it("04시 전은 전날 서비스일(-1), 04시부터 당일(0)", () => {
    expect(serviceDayOffset(3 * 3600 + 59 * 60)).toBe(-1);
    expect(serviceDayOffset(4 * 3600)).toBe(0);
  });

  it("다음 날 04시 전은 당일 서비스일의 24시+(0), 04시부터 다음 날(1)", () => {
    expect(serviceDayOffset(27 * 3600)).toBe(0);
    expect(serviceDayOffset(28 * 3600)).toBe(1);
  });
});
