import { describe, expect, it } from "vitest";
import { routeDisplayName } from "./route-name";

const base = {
  shortName: "CM1",
  longName: "千葉モノレール1号線 Chiba Monorail Line 1",
  nameKo: "",
  nameEn: "",
};

describe("routeDisplayName", () => {
  it("한국어 이름이 있으면 한국어 하나만", () => {
    expect(routeDisplayName({ ...base, nameKo: "지바 모노레일 1호선", nameEn: "Chiba Monorail Line 1" })).toBe(
      "지바 모노레일 1호선"
    );
  });

  it("한국어가 없으면 영어 이름", () => {
    expect(routeDisplayName({ ...base, nameEn: "Chiba Monorail Line 1" })).toBe("Chiba Monorail Line 1");
  });

  it("번역이 없으면 원문 그대로", () => {
    expect(routeDisplayName(base)).toBe("千葉モノレール1号線 Chiba Monorail Line 1");
  });

  it("원문도 없으면 short name", () => {
    expect(routeDisplayName({ ...base, longName: "" })).toBe("CM1");
  });
});
