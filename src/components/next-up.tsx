"use client";

import { usePlaces } from "@/lib/places-context";
import { buildSchedule } from "@/lib/schedule";
import { formatDayTime } from "@/lib/day-tools";
import ModeIcon, { MODE_TEXT } from "@/components/mode-icon";

/** 시트를 접어둔 상태에서도 "지금 뭘 해야 하는지"가 보이도록 하는 한 줄 요약 */
export default function NextUp() {
  const { places, transits, startHour, activeDayIndex } = usePlaces();

  if (places.length === 0) {
    return (
      <p className="w-full px-5 text-sm text-zinc-400">
        지도를 눌러 장소를 추가하세요
      </p>
    );
  }

  const nextIndex = places.findIndex((p) => !p.completed);
  const current = places[nextIndex];

  if (!current) {
    return (
      <div className="w-full px-5">
        <p className="text-[11px] font-medium tracking-wide text-zinc-400">Day {activeDayIndex + 1}</p>
        <p className="mt-0.5 truncate text-sm font-semibold text-emerald-700">
          이 일차의 방문을 모두 마쳤어요
        </p>
      </div>
    );
  }

  const schedule = buildSchedule(places, transits, startHour);
  const block = schedule.blocks.find((b) => b.type === "place" && b.key === current.id);
  const following = places[nextIndex + 1];
  const transit = following
    ? transits.find((t) => t.fromId === current.id && t.toId === following.id)
    : undefined;

  return (
    <div className="flex w-full items-center gap-3 px-5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium tracking-wide text-zinc-400">
          Day {activeDayIndex + 1} · 다음 {nextIndex + 1}/{places.length}
        </p>
        <p className="mt-0.5 flex items-baseline gap-1.5 truncate text-sm font-semibold text-zinc-800">
          {block && (
            <span className="shrink-0 font-mono text-xs font-medium text-zinc-500">
              {formatDayTime(block.start)}
            </span>
          )}
          <span className="truncate">{current.name}</span>
        </p>
      </div>
      {following && (
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600">
          {transit ? (
            <>
              <ModeIcon mode={transit.mode} className="h-3.5 w-3.5" />
              {MODE_TEXT[transit.mode]} {transit.minutes}분
            </>
          ) : (
            "이동 계산 중"
          )}
        </span>
      )}
    </div>
  );
}
