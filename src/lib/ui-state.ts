/**
 * 화면 전용 상태 (저장하지 않음) — 선택한 장소, 펼친 항목, 여행 중 모드.
 * 펼침 키는 장소 id 또는 이동 구간 `${fromId}-${toId}`.
 */
export type SelectSource = "list" | "map";

export interface UiState {
  selectedPlaceId: string | null;
  selectSource: SelectSource | null;
  hoveredPlaceId: string | null;
  expandedKey: string | null;
  travelMode: boolean;
}

export type UiAction =
  | { type: "select"; id: string | null; source: SelectSource }
  | { type: "hover"; id: string | null }
  | { type: "expand"; key: string | null }
  | { type: "setTravelMode"; on: boolean; placeIds: string[] }
  | { type: "reset" };

export const initialUiState: UiState = {
  selectedPlaceId: null,
  selectSource: null,
  hoveredPlaceId: null,
  expandedKey: null,
  travelMode: false,
};

export function segmentKey(fromId: string, toId: string) {
  return `${fromId}-${toId}`;
}

export function uiReducer(s: UiState, a: UiAction): UiState {
  switch (a.type) {
    case "select":
      return { ...s, selectedPlaceId: a.id, selectSource: a.id ? a.source : null };
    case "hover":
      return { ...s, hoveredPlaceId: a.id };
    case "expand":
      return { ...s, expandedKey: a.key };
    case "setTravelMode": {
      // 여행 중에는 장소 편집을 막으므로 펼친 장소 카드는 닫는다
      const closeCard = a.on && s.expandedKey !== null && a.placeIds.includes(s.expandedKey);
      return { ...s, travelMode: a.on, expandedKey: closeCard ? null : s.expandedKey };
    }
    case "reset":
      return { ...initialUiState, travelMode: s.travelMode };
  }
}

/** 현재 일차에 없는 장소를 가리키는 선택·펼침은 없는 것으로 본다 (삭제·일차 이동 뒤 유령 id 방지) */
export function visibleSelection(s: UiState, placeIds: string[]) {
  const ids = new Set(placeIds);
  const keyAlive = (key: string) =>
    ids.has(key) || placeIds.some((from) => key.startsWith(`${from}-`) && ids.has(key.slice(from.length + 1)));
  return {
    selectedPlaceId: s.selectedPlaceId && ids.has(s.selectedPlaceId) ? s.selectedPlaceId : null,
    expandedKey: s.expandedKey && keyAlive(s.expandedKey) ? s.expandedKey : null,
  };
}
