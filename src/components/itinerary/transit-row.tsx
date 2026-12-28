"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronRight } from "lucide-react";
import { usePlaces } from "@/lib/places-context";
import { useUi } from "@/lib/ui-context";
import { isProvisional, segmentKey, segmentMinutes, segmentSignature } from "@/lib/schedule";
import { engineBaseSecs, engineSecsToMinutes, transitGuide } from "@/lib/segment-summary";
import { formatDayTime } from "@/lib/day-tools";
import { computeSegment, computeSegmentOptions, computeSegmentDepartures, type TransitResult } from "@/lib/segment-calc";
import type { TransportMode } from "@/lib/types";
import TransitGuide from "./transit-guide";
import ModeIcon, { MODE_TEXT } from "@/components/mode-icon";

const MODES: TransportMode[] = ["walk", "transit", "taxi"];

// 후보 경로는 지금 구간 출발 시각으로 방금 계산한 결과라 시각을 그대로 보인다
const OPTION_SIGNATURE = "option";

function ResultList({ items, onPick, label, departureMinutes }: {
  items: TransitResult[];
  onPick: (opt: TransitResult) => void;
  label: (opt: TransitResult) => string;
  departureMinutes: number;
}) {
  return (
    <ul className="space-y-1">
      {items.map((opt, i) => {
        const rows = transitGuide(
          { fromId: "", toId: "", mode: "transit", minutes: opt.durationMinutes, steps: opt.steps, stepsSignature: OPTION_SIGNATURE },
          departureMinutes, OPTION_SIGNATURE,
        );
        return (
          <li key={i}>
            <button
              onClick={() => onPick(opt)}
              className="w-full rounded-lg border border-zinc-100 bg-white px-3 py-2.5 text-left transition-colors hover:border-zinc-400"
            >
              <span className="mb-1 block text-xs font-medium text-zinc-700">
                {label(opt)} · {opt.transfers === 0 ? "환승 없음" : `환승 ${opt.transfers}회`}
              </span>
              <TransitGuide rows={rows} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** 장소 사이 이동 한 줄. 누르면 수단·시간·경로를 펼쳐 편집한다. 접혀도 마운트를 유지해 진행 중 요청을 관리한다. */
export default function TransitRow({ fromId, toId, departureMinutes, travelDate, readOnly }: {
  fromId: string;
  toId: string;
  /** 이 구간의 타임라인상 시작 시각 (하루 기준 분) */
  departureMinutes: number;
  travelDate?: string;
  /** 여행 중 모드 — 펼쳐도 경로 상세만 보인다 */
  readOnly: boolean;
}) {
  const {
    places, transits, activeDayIndex, planGeneration,
    updateTransit, setSegmentForDay, setDirectionsResult, setTransitPaths,
  } = usePlaces();
  const { expandedKey, expand } = useUi();
  const key = segmentKey(fromId, toId);
  const open = expandedKey === key;
  const transit = transits.find((t) => t.fromId === fromId && t.toId === toId);
  const fromPlace = places.find((p) => p.id === fromId);
  const toPlace = places.find((p) => p.id === toId);
  const signature = fromPlace && toPlace ? segmentSignature(departureMinutes, travelDate, fromPlace, toPlace) : "";
  const rows = transitGuide(transit, departureMinutes, signature);
  const provisional = isProvisional(transit);
  const mode: TransportMode = transit?.mode ?? "walk";
  const minutes = segmentMinutes(transit);
  const [isPending, startTransition] = useTransition();
  const [autoError, setAutoError] = useState<string | null>(null);
  // 대안 경로 목록 (열려 있을 때만 값 존재 — 재계산이 싸서 캐시하지 않음)
  const [options, setOptions] = useState<TransitResult[] | null>(null);
  // 출발 시간대 프로필 (rRAPTOR) — 구간 시작 시각부터 1시간
  const [departures, setDepartures] = useState<TransitResult[] | null>(null);
  const requestVersion = useRef(0);
  useEffect(() => {
    // 출발 조건이나 플랜이 바뀌면 이전 검색·지도 콜백은 폐기한다.
    return () => { requestVersion.current += 1; };
  }, [places, departureMinutes, travelDate, activeDayIndex, planGeneration]);

  const departureHour = departureMinutes / 60;
  const at = (secs: number) => formatDayTime(engineSecsToMinutes(departureMinutes, secs));

  function fail(error: string) {
    setAutoError(error);
    expand(key); // 오류는 펼친 채로 보여준다
  }

  // 수단 클릭 = 그 수단으로 즉시 재계산 (자체 엔진이라 비용 없음)
  function handleModeClick(mode: TransportMode) {
    if (transit && mode === transit.mode) return; // 같은 수단 재클릭은 no-op (수동 분 입력 보호)
    const from = places.find((p) => p.id === fromId);
    const to = places.find((p) => p.id === toId);
    if (!from || !to) return;

    const day = activeDayIndex; // 결과는 클릭 시점의 일차에 기록
    setAutoError(null);
    setOptions(null);
    setDepartures(null);
    setDirectionsResult(fromId, toId, null);
    setTransitPaths(fromId, toId, null);

    const version = ++requestVersion.current;
    startTransition(async () => {
      const result = await computeSegment(mode, from, to, departureHour, travelDate);
      if (version !== requestVersion.current) return;
      if (!result.ok) {
        // 항목을 만들지 않는다 — 가짜 시간이 일정에 섞이지 않게 (기존 값 유지)
        fail(result.error);
        return;
      }
      setSegmentForDay(day, fromId, toId, mode, result.data.minutes,
        { steps: result.data.steps, stepsSignature: segmentSignature(departureMinutes, travelDate, from, to) });
      if (result.data.paths && result.data.paths.length > 0) setTransitPaths(fromId, toId, result.data.paths, day);

      // 도보는 구글 SDK가 로드돼 있으면 지도에 정밀 경로 표시 (실패해도 무시)
      if (mode === "walk" && typeof google !== "undefined") {
        try {
          new google.maps.DirectionsService().route(
            {
              origin: { lat: from.lat, lng: from.lng },
              destination: { lat: to.lat, lng: to.lng },
              travelMode: google.maps.TravelMode.WALKING,
            },
            (sdkResult, status) => {
              if (version !== requestVersion.current) return;
              if (status === google.maps.DirectionsStatus.OK && sdkResult) setDirectionsResult(fromId, toId, sdkResult, day);
            }
          );
        } catch {
          /* 지도 미로드 — 근사 시간만 사용 */
        }
      }
    });
  }

  function handleMinChange(raw: string) {
    const val = parseInt(raw, 10);
    if (!isNaN(val) && val > 0) {
      requestVersion.current += 1;
      updateTransit(fromId, toId, mode, val);
    }
  }

  // 대안 경로 목록 토글 — 엔진의 Pareto 집합(빠른 환승 vs 느린 직통 등)
  function handleToggleOptions() {
    if (options) return setOptions(null);
    const from = places.find((p) => p.id === fromId);
    const to = places.find((p) => p.id === toId);
    if (!from || !to) return;
    setAutoError(null);
    setDepartures(null);
    const version = ++requestVersion.current;
    startTransition(async () => {
      const result = await computeSegmentOptions(from, to, departureHour, travelDate);
      if (version !== requestVersion.current) return;
      if (!result.ok) return fail(result.error);
      setOptions(result.data);
    });
  }

  // 출발 시간대 목록 토글 (rRAPTOR) — 구간 시작 시각부터 1시간의 출발 프로필
  function handleToggleDepartures() {
    if (departures) return setDepartures(null);
    const from = places.find((p) => p.id === fromId);
    const to = places.find((p) => p.id === toId);
    if (!from || !to) return;
    setAutoError(null);
    setOptions(null);
    const version = ++requestVersion.current;
    startTransition(async () => {
      const result = await computeSegmentDepartures(from, to, departureMinutes, travelDate);
      if (version !== requestVersion.current) return;
      if (!result.ok) return fail(result.error);
      setDepartures(result.data);
    });
  }

  function applyResult(opt: TransitResult, minutes: number) {
    requestVersion.current += 1;
    const day = activeDayIndex;
    const walkOnly = opt.steps.every((s) => s.type === "walk");
    const from = places.find((p) => p.id === fromId);
    const to = places.find((p) => p.id === toId);
    const stepsSignature = from && to ? segmentSignature(departureMinutes, travelDate, from, to) : undefined;
    setSegmentForDay(day, fromId, toId, walkOnly ? "walk" : "transit", minutes, { steps: opt.steps, stepsSignature });
    setTransitPaths(fromId, toId, opt.paths.length > 0 ? opt.paths : null, day);
    setDirectionsResult(fromId, toId, null);
    setOptions(null);
    setDepartures(null);
  }

  return (
    <li className="relative pb-2 pl-4">
      <span className="absolute -left-px top-0 bottom-0 border-l border-dashed border-zinc-300" />
      <button
        onClick={() => !readOnly && expand(open ? null : key)}
        aria-expanded={readOnly ? undefined : open}
        aria-label={readOnly ? undefined : "이동 수단·시간 편집"}
        className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${readOnly ? "cursor-default" : "hover:bg-zinc-50"}`}
      >
        {isPending ? <span className="text-xs text-zinc-400">계산 중…</span> : <TransitGuide rows={rows} />}
        {!readOnly && (
          <ChevronRight className={`mt-0.5 ml-auto h-4 w-4 shrink-0 text-zinc-300 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden />
        )}
      </button>

      {autoError && <p className="ml-2 text-xs text-red-500">{autoError}</p>}

      {open && !readOnly && (
        <div className="mt-1 ml-2 space-y-2">
            <div className="space-y-2 rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  {MODES.map((current) => (
                    <button
                      key={current}
                      onClick={() => handleModeClick(current)}
                      disabled={isPending}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors disabled:opacity-50 ${
                        current === mode && !provisional ? "bg-zinc-700 text-white" : "text-zinc-400 hover:bg-white hover:text-zinc-600"
                      }`}
                      title={MODE_TEXT[current]}
                      aria-label={MODE_TEXT[current]}
                      aria-pressed={current === mode && !provisional}
                    >
                      <ModeIcon mode={current} />
                    </button>
                  ))}
                </div>
                <span className="text-xs text-zinc-300">·</span>
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={minutes}
                  aria-label="이동 시간(분)"
                  onChange={(e) => handleMinChange(e.target.value)}
                  className="h-9 w-12 rounded-lg border border-zinc-200 bg-white px-1 text-center text-sm outline-none focus:border-zinc-400"
                />
                <span className="text-xs text-zinc-400">분</span>
              </div>
              {mode === "transit" && !isPending && (
                <div className="flex gap-1.5">
                  <button
                    onClick={handleToggleOptions}
                    className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-700"
                  >
                    {options ? "닫기" : "다른 경로"}
                  </button>
                  <button
                    onClick={handleToggleDepartures}
                    className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-700"
                  >
                    {departures ? "닫기" : "출발 시간"}
                  </button>
                </div>
              )}
            </div>

          {options && (
            <ResultList
              items={options}
              departureMinutes={departureMinutes}
              onPick={(opt) => applyResult(opt, opt.durationMinutes)}
              label={(opt) => `${at(opt.endSecs)} 도착 · ${opt.durationMinutes}분`}
            />
          )}

          {departures && (
            <div className="space-y-1">
              <p className="pl-1 text-[11px] text-zinc-400">{formatDayTime(departureMinutes)}부터 1시간 내 출발</p>
              <ResultList
                items={departures}
                departureMinutes={departureMinutes}
                // 구간 시작부터 그 열차 출발까지의 대기를 포함한 시간으로 반영
                onPick={(opt) => applyResult(opt, Math.max(1, Math.ceil((opt.endSecs - engineBaseSecs(departureMinutes)) / 60)))}
                label={(opt) => `${at(opt.startSecs)} 출발 → ${at(opt.endSecs)} 도착`}
              />
            </div>
          )}

        </div>
      )}
    </li>
  );
}
