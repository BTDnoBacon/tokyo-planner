"use client";

import { useState } from "react";
import {
  DndContext, MouseSensor, TouchSensor, closestCenter, pointerWithin, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BedDouble, GripVertical, Plus, Trash2 } from "lucide-react";
import { usePlaces } from "@/lib/places-context";
import { useUi } from "@/lib/ui-context";
import { useDayDate } from "@/lib/use-travel-date";
import { formatShortDate } from "@/lib/day-tools";
import { useConfirmRemoveDay } from "./day-menu";
import type { DayPlan, Place } from "@/lib/types";

// 일차 묶음의 끌기 id — 장소 id(UUID)와 겹치지 않게 접두를 붙인다
const DAY = "day:";
const dayId = (i: number) => `${DAY}${i}`;
const isDayId = (id: unknown) => String(id).startsWith(DAY);

// 일차를 끌 때는 일차끼리만, 장소를 끌 때는 포인터 아래 장소를 먼저 보고 없으면 그 일차(끝에 붙이기)
const collision: CollisionDetection = (args) => {
  if (isDayId(args.active.id)) {
    return closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => isDayId(c.id)) });
  }
  const hits = pointerWithin(args);
  const place = hits.find((h) => !isDayId(h.id));
  if (place) return [place];
  if (hits.length > 0) return hits;
  return closestCenter(args);
};

function PlaceChip({ place }: { place: Place }) {
  const fixed = !!place.lodgingRole;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: place.id, disabled: fixed });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      {...attributes}
      {...listeners}
      onClick={(e) => e.stopPropagation()}
      className={`flex max-w-full items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${
        fixed ? "border-blue-100 bg-blue-50 text-blue-900" : "cursor-grab border-zinc-200 bg-white text-zinc-700 active:cursor-grabbing"
      }`}
    >
      {fixed && <BedDouble className="h-3 w-3 shrink-0" aria-hidden />}
      <span className="truncate">{place.name}</span>
    </li>
  );
}

function DayName({ index, name }: { index: number; name?: string }) {
  const { renameDay } = usePlaces();
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <input
        autoFocus
        defaultValue={name ?? ""}
        placeholder="예: 아사쿠사·우에노"
        aria-label={`Day ${index + 1} 이름`}
        onClick={(e) => e.stopPropagation()}
        onBlur={(e) => {
          renameDay(index, e.target.value);
          setEditing(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setEditing(false);
        }}
        className="min-w-0 flex-1 rounded border border-zinc-200 bg-white px-2 py-1 text-sm outline-none focus:border-zinc-400"
      />
    );
  }
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      className={`min-w-0 truncate rounded px-1 py-0.5 text-left text-sm hover:bg-zinc-100 ${name ? "font-medium text-zinc-800" : "text-zinc-400"}`}
    >
      {name ?? "이름 붙이기"}
    </button>
  );
}

function DayBlock({ day, index, date, canRemove }: { day: DayPlan; index: number; date?: string; canRemove: boolean }) {
  const { activeDayIndex, setActiveDay } = usePlaces();
  const { setOverview } = useUi();
  const confirmRemoveDay = useConfirmRemoveDay();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: dayId(index) });
  const active = index === activeDayIndex;

  function open() {
    setActiveDay(index);
    setOverview(false);
  }

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      onClick={open}
      className={`cursor-pointer rounded-xl border px-3 py-2.5 transition-colors ${
        active ? "border-zinc-400 bg-white" : "border-zinc-100 bg-zinc-50 hover:border-zinc-200"
      }`}
    >
      <div className="flex items-center gap-1.5">
        <button
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="-ml-1.5 flex h-7 w-6 shrink-0 cursor-grab touch-none items-center justify-center text-zinc-300 hover:text-zinc-500 active:cursor-grabbing"
          aria-label={`Day ${index + 1} 순서 변경`}
        >
          <GripVertical className="h-4 w-4" aria-hidden />
        </button>
        <span className="shrink-0 text-sm font-semibold text-zinc-900">Day {index + 1}</span>
        {date && <span className="shrink-0 text-xs text-zinc-500">{formatShortDate(date)}</span>}
        <DayName key={day.name ?? ""} index={index} name={day.name} />
        <span className="ml-auto shrink-0 text-xs text-zinc-400">{day.places.length}곳</span>
        {canRemove && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              confirmRemoveDay(index);
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 hover:text-red-500"
            aria-label={`Day ${index + 1} 삭제`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
      </div>
      <SortableContext items={day.places.map((p) => p.id)} strategy={rectSortingStrategy}>
        <ul className="mt-2 flex min-h-8 flex-wrap gap-1.5">
          {day.places.length === 0 && <li className="py-1 text-xs text-zinc-400">장소를 여기로 끌어 놓으세요</li>}
          {day.places.map((place) => (
            <PlaceChip key={place.id} place={place} />
          ))}
        </ul>
      </SortableContext>
    </li>
  );
}

/** 일차 전체 보기 — 장소를 다른 일차로 끌어 옮기고, 일차 순서를 바꾸고, 이름을 붙인다 */
export default function DayOverview() {
  const { days, addDay, movePlaceToDay, reorderDays } = usePlaces();
  const dayDate = useDayDate();
  // 마우스는 5px 움직이면, 터치는 길게 눌러야 끌기 시작 — 시트 스크롤과 겹치지 않게
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const dayOf = (id: unknown) =>
      isDayId(id) ? Number(String(id).slice(DAY.length)) : days.findIndex((d) => d.places.some((p) => p.id === id));
    const toDay = dayOf(over.id);
    if (toDay < 0) return;
    if (isDayId(active.id)) {
      reorderDays(dayOf(active.id), toDay);
      return;
    }
    // 장소 위에 놓으면 그 자리, 일차 묶음에 놓으면 끝(숙소 앞)
    const toIndex = isDayId(over.id) ? undefined : days[toDay].places.findIndex((p) => p.id === over.id);
    movePlaceToDay(String(active.id), toDay, toIndex);
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-zinc-400">장소를 끌어 다른 일차로 옮기고, ≡로 일차 순서를 바꿉니다. 일차를 누르면 그 날 일정으로 갑니다.</p>
      <DndContext sensors={sensors} collisionDetection={collision} onDragEnd={handleDragEnd}>
        <SortableContext items={days.map((_, i) => dayId(i))} strategy={verticalListSortingStrategy}>
          <ol className="space-y-2">
            {days.map((day, i) => (
              <DayBlock key={dayId(i)} day={day} index={i} date={dayDate(i)} canRemove={days.length > 1} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <button
        onClick={addDay}
        className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-300 py-2.5 text-xs text-zinc-500 hover:border-zinc-400 hover:text-zinc-700"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        일차 추가
      </button>
    </div>
  );
}
