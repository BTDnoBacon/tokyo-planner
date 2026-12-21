"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

export type SheetSnap = "peek" | "half" | "full";

/** 접힌 시트에서 보이는 높이(px) — page.tsx의 지도 하단 여백과 맞춰야 한다 */
export const PEEK_HEIGHT = 88;
/** 시트 전체 높이 (뷰포트 대비) — 지도가 항상 조금은 보이게 */
const FULL_DVH = 92;
/** 중간 스냅에서 보이는 높이 (뷰포트 대비) */
const HALF_DVH = 55;
/** 이 거리 미만은 탭으로 보고 드래그를 시작하지 않는다 */
const DRAG_THRESHOLD = 6;
/** 가장 가까운 스냅이 출발점과 같아도, 이만큼 끌었으면 한 단계 이동시킨다 */
const STEP_DISTANCE = 60;

const ORDER: SheetSnap[] = ["peek", "half", "full"];

/** 드래그 전(측정 전)에도 올바른 위치에 그려지도록 하는 CSS 폴백 */
function fallbackOffset(snap: SheetSnap) {
  if (snap === "full") return "0px";
  if (snap === "half") return `${FULL_DVH - HALF_DVH}dvh`;
  return `calc(${FULL_DVH}dvh - ${PEEK_HEIGHT}px)`;
}

function isMobileViewport() {
  return window.matchMedia("(max-width: 767px)").matches;
}

interface Props {
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  /** 접힌 상태에서도 보이는 영역 */
  peek: ReactNode;
  /** 스크롤되지 않고 고정되는 영역 (헤더·탭) */
  header: ReactNode;
  children: ReactNode;
}

/**
 * 모바일 전용 드래그 바텀시트. 데스크톱(md 이상)에서는 좌측 사이드바로 전환되며
 * transform도 CSS에서 무효화되므로 이 컴포넌트의 드래그 로직은 동작하지 않는다.
 */
export default function BottomSheet({ snap, onSnapChange, peek, header, children }: Props) {
  const sheetRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // 시트 높이와 뷰포트 높이 — dvh는 브라우저 크롬에 따라 변해서 실측한다
  const [metrics, setMetrics] = useState<{ sheet: number; view: number } | null>(null);
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const drag = useRef<{
    startY: number;
    startOffset: number;
    startSnap: SheetSnap;
    active: boolean;
    fromContent: boolean;
  } | null>(null);
  // 드래그 직후의 handle click이 스냅을 한 번 더 바꾸지 않게
  const dragged = useRef(false);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const measure = () =>
      setMetrics({ sheet: el.getBoundingClientRect().height, view: window.innerHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const offsetFor = useCallback(
    (target: SheetSnap): number | null => {
      if (!metrics) return null;
      if (target === "full") return 0;
      const visible = target === "peek" ? PEEK_HEIGHT : metrics.view * (HALF_DVH / 100);
      return Math.max(0, Math.round(metrics.sheet - visible));
    },
    [metrics]
  );

  /**
   * 드래그는 window에서 추적한다 — 시트를 위로 끌면 포인터가 시트 밖(지도 위)으로 나가므로
   * aside의 pointermove만으로는 제스처가 끊긴다. setPointerCapture는 capture 중 click의
   * target이 바뀌어 핸들 탭을 망가뜨리므로 쓰지 않는다.
   */
  function handlePointerDown(e: PointerEvent<HTMLElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (!isMobileViewport() || !metrics) return;
    const startOffset = dragOffset ?? offsetFor(snap);
    if (startOffset === null) return;

    dragged.current = false;
    const state = {
      startY: e.clientY,
      startOffset,
      startSnap: snap,
      active: false,
      fromContent: !!contentRef.current?.contains(e.target as Node),
    };
    drag.current = state;
    const max = offsetFor("peek") ?? 0;
    let latest = startOffset;

    const onMove = (ev: globalThis.PointerEvent) => {
      const dy = ev.clientY - state.startY;
      if (!state.active) {
        if (Math.abs(dy) < DRAG_THRESHOLD) return;
        // 콘텐츠에서 시작한 제스처는 스크롤이 맨 위이고 아래로 끌 때만 시트를 움직인다
        if (state.fromContent && !((contentRef.current?.scrollTop ?? 0) <= 0 && dy > 0)) {
          cleanup();
          return;
        }
        state.active = true;
        dragged.current = true;
      }
      latest = Math.min(Math.max(state.startOffset + dy, 0), max);
      setDragOffset(latest);
    };

    const onUp = () => {
      const wasActive = state.active;
      cleanup();
      if (!wasActive) return;

      let nearest = state.startSnap;
      let best = Infinity;
      for (const candidate of ORDER) {
        const offset = offsetFor(candidate);
        if (offset === null) continue;
        const distance = Math.abs(offset - latest);
        if (distance < best) {
          best = distance;
          nearest = candidate;
        }
      }

      // 충분히 끌었는데 제자리로 돌아가려 하면 끌던 방향으로 한 단계 보낸다
      const dy = latest - state.startOffset;
      if (nearest === state.startSnap && Math.abs(dy) > STEP_DISTANCE) {
        const index = ORDER.indexOf(state.startSnap) + (dy > 0 ? -1 : 1);
        if (index >= 0 && index < ORDER.length) nearest = ORDER[index];
      }

      setDragOffset(null);
      onSnapChange(nearest);
    };

    function cleanup() {
      drag.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function handleHandleClick() {
    if (dragged.current) return;
    onSnapChange(snap === "full" ? "peek" : ORDER[ORDER.indexOf(snap) + 1]);
  }

  const offset = dragOffset ?? offsetFor(snap);
  const dragging = dragOffset !== null;

  return (
    <aside
      ref={sheetRef}
      onPointerDown={handlePointerDown}
      style={
        {
          "--sheet-offset": offset === null ? fallbackOffset(snap) : `${offset}px`,
          "--sheet-height": `${FULL_DVH}dvh`,
        } as React.CSSProperties
      }
      className={`absolute inset-x-0 bottom-0 z-20 flex h-[var(--sheet-height)] translate-y-[var(--sheet-offset)] flex-col overflow-hidden rounded-t-2xl border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.15)] md:static md:order-first md:h-full md:w-96 md:shrink-0 md:translate-y-0 md:rounded-none md:border-r md:border-t-0 md:pb-0 md:shadow-none ${
        dragging ? "" : "transition-transform duration-300 ease-out"
      }`}
    >
      {/* 시트 핸들 — 탭하면 다음 단계로, 끌면 자유 이동 */}
      <button
        onClick={handleHandleClick}
        className="flex shrink-0 touch-none justify-center py-2.5 md:hidden"
        aria-label={snap === "full" ? "플래너 접기" : "플래너 펼치기"}
      >
        <span className="h-1 w-10 rounded-full bg-zinc-300" />
      </button>

      {/* 접힌 상태에서도 보이는 요약 — PEEK_HEIGHT를 정확히 채워 아래 헤더가 비쳐 보이지 않게 */}
      <div className="flex min-h-16 shrink-0 touch-none items-center md:hidden">{peek}</div>

      {/* 스크롤되지 않는 헤더·탭 */}
      <div className="shrink-0">{header}</div>

      <div
        ref={contentRef}
        className={`min-h-0 flex-1 overscroll-contain md:overflow-y-auto ${
          snap === "peek" ? "overflow-hidden" : "overflow-y-auto"
        }`}
      >
        {children}
      </div>
    </aside>
  );
}
