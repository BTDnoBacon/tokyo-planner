"use client";

import { useEffect, useRef, useState } from "react";
import { Ellipsis } from "lucide-react";
import { usePlaces } from "@/lib/places-context";
import { suggestOrder } from "@/lib/day-tools";

const HOURS = Array.from({ length: 24 }, (_, h) => h);

/** 일차 삭제 — 장소가 있으면 확인을 받는다. 일차 메뉴와 전체 보기가 함께 쓴다. 지웠으면 true */
export function useConfirmRemoveDay() {
  const { days, removeDay } = usePlaces();
  return (index: number) => {
    const count = days[index]?.places.length ?? 0;
    if (count > 0 && !window.confirm(`Day ${index + 1}의 장소 ${count}곳이 함께 삭제됩니다. 계속할까요?`)) return false;
    removeDay(index);
    return true;
  };
}

/**
 * 일차 설정 — 출발 시각, 숙소 왕복, 방문 순서 제안, 일차 삭제.
 * onOpen: 메뉴를 열 때 — 모바일 시트를 끝까지 올려 메뉴가 잘리지 않게 한다
 */
export default function DayMenu({ onOpen }: { onOpen?: () => void }) {
  const { places, days, activeDayIndex, startHour, setStartHour, setLodging, clearLodging, applyOrder } = usePlaces();
  const [open, setOpen] = useState(false);
  const [lodgingId, setLodgingId] = useState("");
  const [allDays, setAllDays] = useState(false);
  const [preview, setPreview] = useState<ReturnType<typeof suggestOrder> | null>(null);
  const [source, setSource] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const fingerprint = JSON.stringify(places);
  const current = source === fingerprint ? preview : null;

  // 바깥 클릭·Esc로 닫기
  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const confirmRemoveDay = useConfirmRemoveDay();

  function handleRemoveDay() {
    if (confirmRemoveDay(activeDayIndex)) setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        onClick={() => {
          if (!open) onOpen?.();
          setOpen(!open);
        }}
        aria-label="일차 설정"
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-700"
      >
        <Ellipsis className="h-4 w-4" aria-hidden />
      </button>

      {open && (
        <div className="absolute top-full right-0 z-20 mt-1.5 w-72 space-y-3 rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-600 shadow-lg">
          <label className="flex items-center justify-between gap-2">
            <span className="font-medium text-zinc-800">출발 시각</span>
            <select
              value={startHour}
              onChange={(e) => setStartHour(Number(e.target.value))}
              className="rounded border border-zinc-200 bg-white p-1.5"
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
              ))}
            </select>
          </label>

          {places.length > 0 && (
            <div className="space-y-2 border-t border-zinc-100 pt-3">
              <p className="font-medium text-zinc-800">숙소 왕복</p>
              <p>지도에서 숙소를 장소로 추가한 뒤 선택하세요.</p>
              <select
                aria-label="숙소로 사용할 장소"
                value={places.some((p) => p.id === lodgingId) ? lodgingId : ""}
                onChange={(e) => setLodgingId(e.target.value)}
                className="w-full rounded border border-zinc-200 bg-white p-2"
              >
                <option value="">숙소 선택</option>
                {places.filter((p) => p.lodgingRole !== "end").map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={allDays} onChange={(e) => setAllDays(e.target.checked)} /> 모든 일차에 같은 숙소 적용
              </label>
              <div className="flex gap-2">
                <button
                  disabled={!places.some((p) => p.id === lodgingId)}
                  onClick={() => setLodging(lodgingId, allDays)}
                  className="rounded bg-blue-600 px-3 py-2 text-white disabled:opacity-40"
                >
                  숙소 왕복 적용
                </button>
                {places.some((p) => p.lodgingRole) && (
                  <button onClick={clearLodging} className="rounded border px-2">이 일차 숙소 해제</button>
                )}
              </div>
            </div>
          )}

          {places.length > 0 && (
            <div className="space-y-2 border-t border-zinc-100 pt-3">
              <button
                disabled={places.length < 4 || places.length > 30}
                onClick={() => {
                  setPreview(suggestOrder(places));
                  setSource(fingerprint);
                }}
                className="rounded border border-zinc-200 px-3 py-2 disabled:opacity-40"
              >
                방문 순서 제안
              </button>
              <p className="text-zinc-500">4~30곳 지원. 출발·도착·예약·방문 완료 지점을 유지하며 직선거리를 줄입니다.</p>
              {current &&
                (current.beforeMeters - current.afterMeters > 1 ? (
                  <div className="space-y-2">
                    <p className="font-medium text-emerald-700">
                      직선거리 약 {((current.beforeMeters - current.afterMeters) / 1000).toFixed(1)}km 감소
                    </p>
                    <p>{current.places.map((p) => p.name).join(" → ")}</p>
                    <p>실제 전철 이동 시간은 다를 수 있습니다. 적용 후 경로를 다시 계산합니다.</p>
                    <button
                      onClick={() => {
                        applyOrder(current.places.map((p) => p.id));
                        setPreview(null);
                      }}
                      className="rounded bg-zinc-800 px-3 py-2 text-white"
                    >
                      이 순서 적용
                    </button>
                  </div>
                ) : (
                  <p>고정 지점을 유지하면서 더 짧아지는 순서를 찾지 못했습니다.</p>
                ))}
            </div>
          )}

          {days.length > 1 && (
            <div className="border-t border-zinc-100 pt-3">
              <button onClick={handleRemoveDay} className="rounded px-1 py-1 text-red-500 hover:text-red-600">
                Day {activeDayIndex + 1} 삭제
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
