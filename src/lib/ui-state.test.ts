import { describe, expect, it } from "vitest";
import { initialUiState, uiReducer, visibleSelection, type UiState } from "./ui-state";

const s0 = initialUiState;

describe("uiReducer", () => {
  it("select는 id와 출처를 기록한다", () => {
    const s = uiReducer(s0, { type: "select", id: "a", source: "list" });
    expect(s.selectedPlaceId).toBe("a");
    expect(s.selectSource).toBe("list");
  });

  it("펼침은 하나만 — 다른 키를 펼치면 바뀐다", () => {
    const s = uiReducer(uiReducer(s0, { type: "expand", key: "a" }), { type: "expand", key: "b" });
    expect(s.expandedKey).toBe("b");
  });

  it("여행 중 모드를 켜면 펼친 장소 카드를 닫는다", () => {
    const s = uiReducer({ ...s0, expandedKey: "a" }, { type: "setTravelMode", on: true, placeIds: ["a", "b"] });
    expect(s.travelMode).toBe(true);
    expect(s.expandedKey).toBeNull();
  });

  it("여행 중 모드를 켜도 펼친 이동 행은 유지한다", () => {
    const s = uiReducer({ ...s0, expandedKey: "a-b" }, { type: "setTravelMode", on: true, placeIds: ["a", "b"] });
    expect(s.expandedKey).toBe("a-b");
  });

  it("reset은 선택·hover·펼침을 비우고 여행 중 모드는 유지한다", () => {
    const busy: UiState = { selectedPlaceId: "a", selectSource: "map", hoveredPlaceId: "b", expandedKey: "a", travelMode: true, overview: false };
    const s = uiReducer(busy, { type: "reset" });
    expect(s).toEqual({ ...s0, travelMode: true });
  });

  it("전체 보기를 켜고 끈다 — 일차 전환(reset)으로는 꺼지지 않는다", () => {
    const on = uiReducer(s0, { type: "setOverview", on: true });
    expect(on.overview).toBe(true);
    expect(uiReducer(on, { type: "reset" }).overview).toBe(true);
    expect(uiReducer(on, { type: "setOverview", on: false }).overview).toBe(false);
  });

  it("여행 중 모드를 켜면 전체 보기를 끈다", () => {
    const s = uiReducer({ ...s0, overview: true }, { type: "setTravelMode", on: true, placeIds: [] });
    expect(s.overview).toBe(false);
    expect(uiReducer({ ...s0, overview: true, travelMode: true }, { type: "setTravelMode", on: false, placeIds: [] }).overview).toBe(true);
  });
});

describe("visibleSelection", () => {
  it("현재 일차에 없는 장소 id는 null로 본다", () => {
    const v = visibleSelection({ ...s0, selectedPlaceId: "x", expandedKey: "x" }, ["a", "b"]);
    expect(v).toEqual({ selectedPlaceId: null, expandedKey: null });
  });

  it("없는 장소가 낀 이동 행 키도 null", () => {
    expect(visibleSelection({ ...s0, expandedKey: "a-x" }, ["a", "b"]).expandedKey).toBeNull();
  });

  it("있는 장소와 이동 행은 그대로", () => {
    expect(visibleSelection({ ...s0, selectedPlaceId: "a", expandedKey: "a-b" }, ["a", "b"])).toEqual({
      selectedPlaceId: "a",
      expandedKey: "a-b",
    });
  });
});

describe("경계 — 장소 키·모드 끄기", () => {
  it("현재 일차의 장소 카드 펼침은 유지된다", () => {
    expect(visibleSelection({ ...s0, expandedKey: "a" }, ["a", "b"]).expandedKey).toBe("a");
  });

  it("여행 중 모드를 끌 때는 펼침을 건드리지 않는다", () => {
    const s = uiReducer({ ...s0, travelMode: true, expandedKey: "a" }, { type: "setTravelMode", on: false, placeIds: ["a"] });
    expect(s.expandedKey).toBe("a");
  });
});
