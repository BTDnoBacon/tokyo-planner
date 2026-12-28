"use client";

import { LayoutList } from "lucide-react";
import { usePlaces } from "@/lib/places-context";
import { useUi } from "@/lib/ui-context";
import DayMenu from "@/components/itinerary/day-menu";

/** 일차 줄 — Day 칩, 일차 추가, 여행 중 모드 토글, 일차 설정 메뉴 */
export default function DayTabs({ onMenuOpen }: { onMenuOpen?: () => void }) {
  const { days, activeDayIndex, addDay, setActiveDay } = usePlaces();
  const { travelMode, setTravelMode, overview, setOverview } = useUi();

  return (
    <div className="flex shrink-0 items-center gap-1.5 border-b border-zinc-100 px-4 py-2">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
        {!travelMode && (
          <button
            onClick={() => setOverview(!overview)}
            aria-pressed={overview}
            className={`flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-medium transition-colors ${
              overview ? "bg-zinc-900 text-white" : "border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-400 hover:text-zinc-700"
            }`}
          >
            <LayoutList className="h-3.5 w-3.5" aria-hidden />
            전체
          </button>
        )}
        {days.map((day, i) => {
          const isActive = !overview && i === activeDayIndex;
          return (
            <button
              key={i}
              onClick={() => {
                setActiveDay(i);
                setOverview(false);
              }}
              className={`flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                isActive
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-200 bg-white text-zinc-500 hover:border-zinc-400 hover:text-zinc-700"
              }`}
            >
              <span className="font-medium whitespace-nowrap">Day {i + 1}</span>
              {day.name && <span className="max-w-20 truncate">{day.name}</span>}
              {day.places.length > 0 && (
                <span className={`text-[10px] ${isActive ? "text-zinc-400" : "text-zinc-400"}`}>{day.places.length}</span>
              )}
            </button>
          );
        })}
        <button
          onClick={addDay}
          className="flex min-h-9 shrink-0 items-center rounded-full border border-zinc-200 px-3.5 text-xs text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-700"
          aria-label="일차 추가"
        >
          +
        </button>
      </div>
      <button
        role="switch"
        aria-checked={travelMode}
        onClick={() => setTravelMode(!travelMode)}
        className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
          travelMode ? "bg-zinc-900 text-white" : "border border-zinc-200 text-zinc-500 hover:border-zinc-400"
        }`}
      >
        <span className={`h-2 w-2 rounded-full ${travelMode ? "bg-emerald-400" : "bg-zinc-300"}`} />
        여행 중
      </button>
      <DayMenu onOpen={onMenuOpen} />
    </div>
  );
}
