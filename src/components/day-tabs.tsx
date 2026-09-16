"use client";

import { usePlaces } from "@/lib/places-context";

export default function DayTabs() {
  const { days, activeDayIndex, addDay, removeDay, setActiveDay } = usePlaces();

  function handleRemove(index: number, placeCount: number) {
    if (
      placeCount > 0 &&
      !window.confirm(`Day ${index + 1}의 장소 ${placeCount}곳이 함께 삭제됩니다. 계속할까요?`)
    ) {
      return;
    }
    removeDay(index);
  }

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2 border-b border-zinc-100 shrink-0">
      {days.map((day, i) => {
        const isActive = i === activeDayIndex;
        const removable = isActive && days.length > 1;
        return (
          <div
            key={i}
            className={`flex shrink-0 items-center rounded-full text-xs transition-colors ${
              isActive
                ? "bg-red-500 text-white"
                : "bg-white border border-zinc-200 text-zinc-500 hover:border-red-300 hover:text-red-500"
            }`}
          >
            <button
              onClick={() => setActiveDay(i)}
              className={`flex min-h-9 items-center gap-1 py-1.5 pl-3.5 ${removable ? "pr-1.5" : "pr-3.5"}`}
            >
              <span className="font-medium whitespace-nowrap">Day {i + 1}</span>
              {day.places.length > 0 && (
                <span className={`text-[10px] ${isActive ? "text-red-100" : "text-zinc-400"}`}>
                  {day.places.length}
                </span>
              )}
            </button>
            {removable && (
              <button
                onClick={() => handleRemove(i, day.places.length)}
                className="flex min-h-9 items-center py-1.5 pr-3 pl-1 leading-none text-red-200 transition-colors hover:text-white"
                aria-label={`Day ${i + 1} 삭제`}
              >
                ×
              </button>
            )}
          </div>
        );
      })}
      <button
        onClick={addDay}
        className="flex min-h-9 shrink-0 items-center rounded-full border border-zinc-200 px-3.5 text-xs text-zinc-500 transition-colors hover:border-red-300 hover:text-red-500"
        aria-label="일차 추가"
      >
        +
      </button>
    </div>
  );
}
