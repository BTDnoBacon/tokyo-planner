"use client";

import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { usePlaces } from "@/lib/places-context";
import { useUi } from "@/lib/ui-context";
import { buildSchedule, isProvisional, PROVISIONAL_TRANSIT_MINUTES } from "@/lib/schedule";
import { formatDayTime, formatDuration } from "@/lib/day-tools";
import { useTravelDate } from "@/lib/use-travel-date";
import Link from "next/link";
import PlaceCard from "./place-card";
import TransitRow from "./transit-row";

/** 장소와 이동을 시간순으로 한 목록에 보여주는 일정 화면 */
export default function Itinerary() {
  const { places, transits, startHour, activeDayIndex, planGeneration, reorderPlaces } = usePlaces();
  const { travelMode } = useUi();
  // 활성 루트의 날짜 + 일차 → 전철 시각표 캘린더(평일/주말)에 반영
  const travelDate = useTravelDate();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  if (places.length === 0) {
    return (
      <div className="py-6 text-center text-sm text-zinc-400">
        <p>지도를 누르거나 검색해 장소를 추가하세요</p>
        <Link href="/trips" className="mt-3 inline-block rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-900">
          추천 여행기에서 시작하기
        </Link>
      </div>
    );
  }

  const { blocks, end } = buildSchedule(places, transits, startHour);
  const nextIndex = places.findIndex((p) => !p.completed);
  const allDone = nextIndex === -1;

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fromIndex = places.findIndex((p) => p.id === active.id);
    const toIndex = places.findIndex((p) => p.id === over.id);
    if (fromIndex !== -1 && toIndex !== -1) reorderPlaces(fromIndex, toIndex);
  }

  const totalMinutes = end - startHour * 60;
  const stayMinutes = places.reduce((s, p) => s + p.stayMinutes, 0);
  const transitMinutes = blocks.filter((b) => b.type === "transit").reduce((sum, b) => sum + b.end - b.start, 0);
  const spareMinutes = totalMinutes - stayMinutes - transitMinutes;
  const hasProvisional = blocks.some(
    (b) => b.type === "transit" && isProvisional(transits.find((t) => t.fromId === b.fromId && t.toId === b.toId))
  );

  return (
    <div className="space-y-3">
      {hasProvisional && (
        <p className="text-xs text-amber-700">아직 계산되지 않은 이동은 임시 {PROVISIONAL_TRANSIT_MINUTES}분으로 표시됩니다. 예약 도착 예상은 계산 후 확인하세요.</p>
      )}
      {totalMinutes > 600 && <p className="text-xs text-amber-700">10시간이 넘는 일정입니다. 휴식이나 방문 장소 수를 확인해보세요.</p>}
      {travelMode && (
        <p className="text-xs text-zinc-500">
          {allDone ? (
            <span className="font-medium text-emerald-700">이 일차의 방문을 모두 마쳤어요</span>
          ) : (
            <>{places.filter((p) => p.completed).length}/{places.length} 완료 · 계획 시각 기준 · 완료 기록은 자동 저장됩니다</>
          )}
        </p>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={places.map((p) => p.id)} strategy={verticalListSortingStrategy}>
          <ol className="relative ml-1 border-l border-zinc-200">
            {blocks.map((block) =>
              block.type === "place" ? (
                <PlaceCard
                  key={block.key}
                  place={places[block.placeIndex!]}
                  block={block}
                  isNext={block.placeIndex === nextIndex}
                />
              ) : (
                <TransitRow
                  key={`${planGeneration}:${activeDayIndex}:${block.key}:${block.start}:${travelDate ?? ""}`}
                  fromId={block.fromId!}
                  toId={block.toId!}
                  departureMinutes={block.start}
                  travelDate={travelDate}
                  readOnly={travelMode}
                />
              )
            )}
            <li className="relative pl-4">
              <span className="absolute top-0.5 -left-1.25 h-2.5 w-2.5 rounded-full bg-zinc-300" />
              <span className="font-mono text-[11px] text-zinc-400">{formatDayTime(end)} 종료</span>
            </li>
          </ol>
        </SortableContext>
      </DndContext>

      <div data-slot="summary" className="flex flex-wrap gap-4 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5 text-xs text-zinc-500">
        {[
          ["총 시간", formatDuration(totalMinutes)],
          ["체류", formatDuration(stayMinutes)],
          ["이동", formatDuration(transitMinutes)],
          ["대기·휴식", formatDuration(spareMinutes)],
          ["장소", `${places.length}곳`],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-zinc-400">{label}</p>
            <p className="mt-0.5 font-medium text-zinc-700">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
