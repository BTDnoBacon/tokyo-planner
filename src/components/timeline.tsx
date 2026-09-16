"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { buildSchedule } from "@/lib/schedule";
import { usePlaces } from "@/lib/places-context";
import { useTravelDate } from "@/lib/use-travel-date";
import { computeSegment, computeSegmentOptions, computeSegmentDepartures, type TransitResult } from "@/lib/segment-calc";
import type { TransportMode, TransitStep } from "@/lib/types";

function formatTime(totalMinutes: number) {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes}분`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

const TRANSPORT_OPTIONS: { mode: TransportMode; icon: string; label: string }[] = [
  { mode: "walk",    icon: "🚶", label: "도보" },
  { mode: "transit", icon: "🚃", label: "전철" },
  { mode: "taxi",    icon: "🚕", label: "택시" },
];

const START_HOUR_OPTIONS = [7, 8, 9, 10, 11] as const;

function TransitStepsList({ steps }: { steps: TransitStep[] }) {
  return (
    <div className="ml-1 mt-1 space-y-1 border-l-2 border-zinc-100 pl-3">
      {steps.map((step, i) => (
        <div key={i} className="flex items-start gap-2">
          {step.type === "walk" ? (
            <>
              <span className="shrink-0 text-base leading-none mt-0.5">🚶</span>
              <span className="text-xs text-zinc-400">도보 {step.minutes}분</span>
            </>
          ) : (
            <>
              <span
                className="shrink-0 mt-1.5 w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: step.color ?? "#888" }}
              />
              <div className="text-xs text-zinc-600 leading-snug">
                <span className="font-medium">{step.lineName}</span>
                {step.fromStation && step.toStation && (
                  <span className="text-zinc-400"> · {step.fromStation} → {step.toStation}</span>
                )}
                <span className="text-zinc-400"> {step.minutes}분</span>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

function TransitBlock({
  fromId,
  toId,
  departureHour,
  departureMinutes,
  travelDate,
}: {
  fromId: string;
  toId: string;
  departureHour: number;
  /** 이 구간의 타임라인상 시작 시각 (하루 기준 분) — 출발 시간대 검색 기준점 */
  departureMinutes: number;
  travelDate?: string;
}) {
  const {
    places, transits, transitSteps, activeDayIndex, planGeneration,
    updateTransit, setSegmentForDay, setDirectionsResult, setTransitSteps, setTransitPaths,
  } = usePlaces();
  const transit = transits.find((t) => t.fromId === fromId && t.toId === toId);
  const steps = transitSteps[`${fromId}-${toId}`] ?? null;
  const [isPending, startTransition] = useTransition();
  const [autoError, setAutoError] = useState<string | null>(null);
  const [showSteps, setShowSteps] = useState(false);
  // 대안 경로 목록 (열려 있을 때만 값 존재 — 재계산이 싸서 캐시하지 않음)
  const [options, setOptions] = useState<TransitResult[] | null>(null);
  // 출발 시간대 프로필 (rRAPTOR) — 구간 시작 시각부터 1시간
  const [departures, setDepartures] = useState<TransitResult[] | null>(null);
  const requestVersion = useRef(0);
  useEffect(() => {
    // 출발 조건이나 플랜이 바뀌면 이전 검색·지도 콜백은 폐기한다.
    return () => { requestVersion.current += 1; };
  }, [places, departureMinutes, travelDate, activeDayIndex, planGeneration]);

  // 엔진의 서비스일 기준 초 ↔ 타임라인 분 변환 기준 (심야 0~4시는 전날 24h+로 표현)
  const engineBaseSecs = departureMinutes * 60 - Math.floor((departureMinutes - 240) / 1440) * 86400;

  const currentMode: TransportMode = transit?.mode ?? "walk";
  const currentMin = transit?.minutes ?? 15;

  // 모드 칩 클릭 = 그 수단으로 즉시 재계산 (자체 엔진이라 비용 없음 — 별도 버튼 불필요)
  function handleModeClick(mode: TransportMode) {
    if (mode === currentMode) return; // 같은 모드 재클릭은 no-op (수동 분 입력 보호)
    const from = places.find((p) => p.id === fromId);
    const to = places.find((p) => p.id === toId);
    if (!from || !to) return;

    const day = activeDayIndex; // 결과는 클릭 시점의 일차에 기록
    setAutoError(null);
    setShowSteps(false);
    setOptions(null);
    setDepartures(null);
    setDirectionsResult(fromId, toId, null);
    setTransitSteps(fromId, toId, null);
    setTransitPaths(fromId, toId, null);

    const version = ++requestVersion.current;
    startTransition(async () => {
      const result = await computeSegment(mode, from, to, departureHour, travelDate);
      if (version !== requestVersion.current) return;
      if (!result.ok) {
        // 항목을 만들지 않는다 — 가짜 시간이 일정에 섞이지 않게 (기존 값 유지)
        setAutoError(result.error);
        return;
      }
      setSegmentForDay(day, fromId, toId, mode, result.data.minutes);
      if (result.data.steps && result.data.steps.length > 0) {
        setTransitSteps(fromId, toId, result.data.steps, day);
        setShowSteps(true);
      }
      if (result.data.paths && result.data.paths.length > 0) {
        setTransitPaths(fromId, toId, result.data.paths, day);
      }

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
              if (status === google.maps.DirectionsStatus.OK && sdkResult) {
                setDirectionsResult(fromId, toId, sdkResult, day);
              }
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
      updateTransit(fromId, toId, currentMode, val);
    }
  }

  // 대안 경로 목록 토글 — 엔진의 Pareto 집합(빠른 환승 vs 느린 직통 등)을 보여준다
  function handleToggleOptions() {
    if (options) {
      setOptions(null);
      return;
    }
    const from = places.find((p) => p.id === fromId);
    const to = places.find((p) => p.id === toId);
    if (!from || !to) return;
    setAutoError(null);
    setDepartures(null);
    const version = ++requestVersion.current;
    startTransition(async () => {
      const result = await computeSegmentOptions(from, to, departureHour, travelDate);
      if (version !== requestVersion.current) return;
      if (!result.ok) {
        setAutoError(result.error);
        return;
      }
      setOptions(result.data);
    });
  }

  // 출발 시간대 목록 토글 (rRAPTOR) — 구간 시작 시각부터 1시간의 출발 프로필
  function handleToggleDepartures() {
    if (departures) {
      setDepartures(null);
      return;
    }
    const from = places.find((p) => p.id === fromId);
    const to = places.find((p) => p.id === toId);
    if (!from || !to) return;
    setAutoError(null);
    setOptions(null);
    const version = ++requestVersion.current;
    startTransition(async () => {
      const result = await computeSegmentDepartures(from, to, departureMinutes, travelDate);
      if (version !== requestVersion.current) return;
      if (!result.ok) {
        setAutoError(result.error);
        return;
      }
      setDepartures(result.data);
    });
  }

  function applyResult(opt: TransitResult, minutes: number) {
    requestVersion.current += 1;
    const day = activeDayIndex;
    const walkOnly = opt.steps.every((s) => s.type === "walk");
    setSegmentForDay(day, fromId, toId, walkOnly ? "walk" : "transit", minutes);
    setTransitSteps(fromId, toId, opt.steps.length > 0 ? opt.steps : null, day);
    setTransitPaths(fromId, toId, opt.paths.length > 0 ? opt.paths : null, day);
    setDirectionsResult(fromId, toId, null);
    setOptions(null);
    setDepartures(null);
    setShowSteps(opt.steps.some((s) => s.type === "train"));
  }

  function handlePickOption(opt: TransitResult) {
    applyResult(opt, opt.durationMinutes);
  }

  // 출발 시간 선택 — 구간 시작부터 그 열차 출발까지의 대기를 포함한 시간으로 반영
  function handlePickDeparture(opt: TransitResult) {
    applyResult(opt, Math.max(1, Math.ceil((opt.endSecs - engineBaseSecs) / 60)));
  }

  const currentOption = TRANSPORT_OPTIONS.find((o) => o.mode === currentMode)!;

  return (
    <li className="pl-4 pb-3 relative">
      <span className="absolute -left-px top-0 bottom-0 border-l border-dashed border-zinc-300" />
      <div className="ml-1 space-y-1">
        <div className="bg-zinc-50 border border-zinc-100 rounded-lg px-3 py-2 space-y-2">
          {/* 1행: 수단 선택 + 시간 입력 */}
          <div className="flex items-center gap-2">
            <div className="flex gap-1">
              {TRANSPORT_OPTIONS.map((opt) => (
                <button
                  key={opt.mode}
                  onClick={() => handleModeClick(opt.mode)}
                  disabled={isPending}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg text-base transition-colors disabled:opacity-50 ${
                    currentMode === opt.mode
                      ? "bg-zinc-700 text-white"
                      : "text-zinc-400 hover:bg-white hover:text-zinc-600"
                  }`}
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={currentMode === opt.mode}
                >
                  {opt.icon}
                </button>
              ))}
            </div>
            <span className="text-zinc-300 text-xs">·</span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={300}
                value={currentMin}
                aria-label="이동 시간(분)"
                onChange={(e) => handleMinChange(e.target.value)}
                className="h-9 w-12 rounded-lg border border-zinc-200 bg-white px-1 text-center text-sm outline-none focus:border-zinc-400"
              />
              <span className="text-xs text-zinc-400">분</span>
            </div>
            <span className="truncate text-xs text-zinc-500">{currentOption.label}</span>
          </div>

          {/* 2행: 상태/경로 보기/다른 경로 */}
          {(isPending || (steps && steps.length > 0) || currentMode === "transit") && (
            <div className="flex items-center gap-1.5">
              {isPending && <span className="text-xs text-zinc-400">계산 중…</span>}
              {!isPending && steps && steps.length > 0 && (
                <button
                  onClick={() => setShowSteps((v) => !v)}
                  className="text-xs px-3 py-1.5 rounded-full border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-400 hover:text-zinc-700 transition-colors"
                >
                  {showSteps ? "접기" : "경로 보기"}
                </button>
              )}
              {!isPending && currentMode === "transit" && (
                <>
                  <button
                    onClick={handleToggleOptions}
                    className="text-xs px-3 py-1.5 rounded-full border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-400 hover:text-zinc-700 transition-colors"
                  >
                    {options ? "닫기" : "다른 경로"}
                  </button>
                  <button
                    onClick={handleToggleDepartures}
                    className="text-xs px-3 py-1.5 rounded-full border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-400 hover:text-zinc-700 transition-colors"
                  >
                    {departures ? "닫기" : "출발 시간"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {autoError && (
          <p className="text-xs text-red-400 ml-1">{autoError}</p>
        )}

        {/* 대안 경로 목록 — 선택하면 그 경로로 교체 */}
        {options && (
          <ul className="ml-1 mt-1 space-y-1">
            {options.map((opt, i) => {
              const lines = opt.steps
                .filter((s) => s.type === "train")
                .map((s) => s.lineName.split(" ")[0]);
              return (
                <li key={i}>
                  <button
                    onClick={() => handlePickOption(opt)}
                    className="w-full rounded-lg border border-zinc-100 bg-white px-3 py-2.5 text-left hover:border-red-300 transition-colors"
                  >
                    <span className="text-xs font-medium text-zinc-700">
                      {formatTime(Math.floor(opt.endSecs / 60))} 도착 · {opt.durationMinutes}분 ·{" "}
                      {opt.transfers === 0 ? "환승 없음" : `환승 ${opt.transfers}회`}
                    </span>
                    {lines.length > 0 && (
                      <span className="block truncate text-[11px] text-zinc-400">
                        {lines.join(" → ")}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {/* 출발 시간대 목록 (rRAPTOR) — 이 시각에 나서면 언제 도착하는지. 선택 시 대기 포함 반영 */}
        {departures && (
          <ul className="ml-1 mt-1 space-y-1">
            <li className="text-[11px] text-zinc-400 pl-1">
              {formatTime(departureMinutes)}부터 1시간 내 출발
            </li>
            {departures.map((opt, i) => {
              const lines = opt.steps
                .filter((s) => s.type === "train")
                .map((s) => s.lineName.split(" ")[0]);
              return (
                <li key={i}>
                  <button
                    onClick={() => handlePickDeparture(opt)}
                    className="w-full rounded-lg border border-zinc-100 bg-white px-3 py-2.5 text-left hover:border-red-300 transition-colors"
                  >
                    <span className="text-xs font-medium text-zinc-700">
                      {formatTime(Math.floor(opt.startSecs / 60))} 출발 →{" "}
                      {formatTime(Math.floor(opt.endSecs / 60))} 도착 ·{" "}
                      {opt.transfers === 0 ? "환승 없음" : `환승 ${opt.transfers}회`}
                    </span>
                    {lines.length > 0 && (
                      <span className="block truncate text-[11px] text-zinc-400">
                        {lines.join(" → ")}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {showSteps && steps && <TransitStepsList steps={steps} />}
      </div>
    </li>
  );
}

export default function Timeline() {
  const { places, transits, startHour, setStartHour, activeDayIndex, planGeneration } = usePlaces();
  // 활성 루트의 날짜 + 일차 → 전철 시각표 캘린더(평일/주말)에 반영
  const travelDate = useTravelDate();

  if (places.length === 0) {
    return (
      <p className="text-sm text-zinc-400 py-4 text-center">
        장소를 추가하면 타임라인이 생성됩니다
      </p>
    );
  }

  const { blocks, end: cursor } = buildSchedule(places, transits, startHour);

  return (
    <div className="mt-2 space-y-1">
      {blocks.some((b) => b.type === "transit" && !transits.some((t) => t.fromId === b.fromId && t.toId === b.toId)) && (
        <p className="mb-3 text-xs text-amber-700">아직 계산되지 않은 이동은 임시 15분으로 표시됩니다. 예약 도착 예상은 계산 후 확인하세요.</p>
      )}
      {/* 시작 시간 선택 */}
      {cursor - startHour * 60 > 600 && <p className="mb-3 text-xs text-amber-700">10시간이 넘는 일정입니다. 휴식이나 방문 장소 수를 확인해보세요.</p>}
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-xs text-zinc-400 shrink-0">시작</span>
        <div className="flex flex-wrap gap-1">
          {START_HOUR_OPTIONS.map((h) => (
            <button
              key={h}
              onClick={() => setStartHour(h)}
              className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                startHour === h
                  ? "bg-zinc-800 text-white"
                  : "bg-zinc-100 text-zinc-500 hover:bg-zinc-200"
              }`}
            >
              {h}시
            </button>
          ))}
        </div>
      </div>

      <ol className="relative border-l border-zinc-200 ml-1 space-y-0">
        {blocks.map((block) => {
          if (block.type === "place") {
            const place = places[block.placeIndex!];
            const totalMinutes = cursor - startHour * 60;
            const barWidth = totalMinutes > 0 ? Math.round((place.stayMinutes / totalMinutes) * 100) : 0;
            return (
              <li key={block.key} className="pl-4 pb-4 relative">
                <span className="absolute -left-1.25 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-red-400 bg-white" />
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                    {formatTime(block.start)}–{formatTime(block.end)}
                  </span>
                  <span className="text-xs text-zinc-400 shrink-0">
                    {formatDuration(place.stayMinutes)}
                  </span>
                </div>
                <p className="text-sm font-medium text-zinc-800 mt-0.5 leading-snug">
                  {place.name}
                </p>
                {place.appointmentMinutes !== undefined && (
                  <p className={`mt-1 text-xs ${block.lateMinutes ? "font-medium text-red-600" : "text-emerald-700"}`}>
                    예약 {place.appointmentMinutes >= 1440 ? "+1일 " : ""}{formatTime(place.appointmentMinutes)} · {block.lateMinutes ? `${block.lateMinutes}분 지각 예상` : `${block.waitMinutes ?? 0}분 여유`}
                  </p>
                )}
                {!!block.bufferMinutes && <p className="mt-1 text-xs text-blue-700">방문 후 준비·휴식 {block.bufferMinutes}분</p>}
                {place.memo && (
                  <p className="text-xs text-zinc-400 mt-0.5 leading-snug break-words">
                    {place.memo}
                  </p>
                )}
                <div className="mt-1.5 h-1 w-full rounded-full bg-zinc-100">
                  <div
                    className="h-1 rounded-full bg-red-300 transition-all duration-500"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </li>
            );
          }

          return (
            <TransitBlock
              key={`${planGeneration}:${activeDayIndex}:${block.key}:${block.start}:${travelDate ?? ""}`}
              fromId={block.fromId!}
              toId={block.toId!}
              departureHour={block.start / 60}
              departureMinutes={block.start}
              travelDate={travelDate}
            />
          );
        })}

        <li className="pl-4 relative">
          <span className="absolute -left-1.25 top-0.5 h-2.5 w-2.5 rounded-full bg-zinc-300" />
          <span className="text-[11px] font-mono text-zinc-400">
            {formatTime(cursor)} 종료
          </span>
        </li>
      </ol>

      {/* 요약 */}
      {(() => {
        const totalMinutes = cursor - startHour * 60;
        const stayMinutes = places.reduce((s, p) => s + p.stayMinutes, 0);
        const transitMinutes = blocks.filter((b) => b.type === "transit").reduce((sum, b) => sum + b.end - b.start, 0);
        const spareMinutes = totalMinutes - stayMinutes - transitMinutes;
        return (
          <div className="mt-3 rounded-xl bg-zinc-50 border border-zinc-100 px-3 py-2.5 flex flex-wrap gap-4 text-xs text-zinc-500">
            <div>
              <p className="text-zinc-400">총 시간</p>
              <p className="font-medium text-zinc-700 mt-0.5">{formatDuration(totalMinutes)}</p>
            </div>
            <div>
              <p className="text-zinc-400">체류</p>
              <p className="font-medium text-zinc-700 mt-0.5">{formatDuration(stayMinutes)}</p>
            </div>
            <div>
              <p className="text-zinc-400">이동</p>
              <p className="font-medium text-zinc-700 mt-0.5">{formatDuration(transitMinutes)}</p>
            </div>
            <div>
              <p className="text-zinc-400">대기·휴식</p>
              <p className="font-medium text-zinc-700 mt-0.5">{formatDuration(spareMinutes)}</p>
            </div>
            <div>
              <p className="text-zinc-400">장소</p>
              <p className="font-medium text-zinc-700 mt-0.5">{places.length}곳</p>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
