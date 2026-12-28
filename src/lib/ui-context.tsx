"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from "react";
import { usePlaces } from "@/lib/places-context";
import { initialUiState, uiReducer, visibleSelection, type SelectSource, type UiState } from "@/lib/ui-state";

interface UiContextValue extends UiState {
  select: (id: string | null, source: SelectSource) => void;
  hover: (id: string | null) => void;
  expand: (key: string | null) => void;
  setTravelMode: (on: boolean) => void;
  setOverview: (on: boolean) => void;
}

const UiContext = createContext<UiContextValue | null>(null);

export function UiProvider({ children }: { children: React.ReactNode }) {
  const { places, activeDayIndex, planGeneration } = usePlaces();
  const [state, dispatch] = useReducer(uiReducer, initialUiState);
  const placeIds = useMemo(() => places.map((p) => p.id), [places]);

  // 일차 전환·플랜 교체 시 선택·펼침을 비운다
  useEffect(() => {
    dispatch({ type: "reset" });
  }, [activeDayIndex, planGeneration]);

  const select = useCallback((id: string | null, source: SelectSource) => dispatch({ type: "select", id, source }), []);
  const hover = useCallback((id: string | null) => dispatch({ type: "hover", id }), []);
  const expand = useCallback((key: string | null) => dispatch({ type: "expand", key }), []);
  const setTravelMode = useCallback(
    (on: boolean) => dispatch({ type: "setTravelMode", on, placeIds }),
    [placeIds]
  );

  const setOverview = useCallback((on: boolean) => dispatch({ type: "setOverview", on }), []);

  const visible = visibleSelection(state, placeIds);
  const value: UiContextValue = { ...state, ...visible, select, hover, expand, setTravelMode, setOverview };
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi는 UiProvider 안에서만 쓸 수 있습니다");
  return ctx;
}
