"use client";

import { useEffect, useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BedDouble, Check, ChevronRight, GripVertical, Trash2 } from "lucide-react";
import type { Place } from "@/lib/types";
import type { ScheduleBlock } from "@/lib/schedule";
import { usePlaces } from "@/lib/places-context";
import { useUi } from "@/lib/ui-context";
import { formatDayTime } from "@/lib/day-tools";

const STAY_OPTIONS = [30, 60, 90, 120, 180, 240] as const;
const BUFFER_OPTIONS = [0, 5, 10, 15, 20, 30, 60] as const;

function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes}분`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

function NameField({ id, name }: { id: string; name: string }) {
  const { renamePlace } = usePlaces();
  const [draft, setDraft] = useState(name);
  function commit() {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== name) renamePlace(id, trimmed);
    else setDraft(name);
  }
  return (
    <label className="flex items-center justify-between gap-2">
      이름
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setDraft(name);
        }}
        className="min-w-0 flex-1 rounded border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-800 outline-none focus:border-red-400"
      />
    </label>
  );
}

function MemoField({ id, memo }: { id: string; memo?: string }) {
  const { updateMemo } = usePlaces();
  const [draft, setDraft] = useState(memo ?? "");
  return (
    <label className="flex items-center justify-between gap-2">
      메모
      <input
        value={draft}
        maxLength={100}
        placeholder="메모 입력 (최대 100자)"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft !== (memo ?? "") && updateMemo(id, draft)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setDraft(memo ?? "");
        }}
        className="min-w-0 flex-1 rounded border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-700 outline-none focus:border-red-400"
      />
    </label>
  );
}

/** 펼친 카드의 편집 패널 — 기존 장소 탭의 편집 기능 그대로 */
function PlaceEditor({ place }: { place: Place }) {
  const { days, activeDayIndex, removePlace, updateStayMinutes, updatePlaceOptions, movePlaceToDay } = usePlaces();
  const appt = place.appointmentMinutes;
  return (
    <div className="mt-2 space-y-3 border-t border-zinc-100 pt-3 text-xs text-zinc-600" onClick={(e) => e.stopPropagation()}>
      <NameField id={place.id} name={place.name} />

      <div>
        <p className="mb-1.5">체류 시간</p>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-x-visible">
          {STAY_OPTIONS.map((min) => (
            <button
              key={min}
              onClick={() => updateStayMinutes(place.id, min)}
              className={`shrink-0 rounded-full px-3 py-2 text-xs transition-colors ${
                place.stayMinutes === min
                  ? "bg-red-500 text-white"
                  : "border border-zinc-200 bg-white text-zinc-500 hover:border-red-300 hover:text-red-500"
              }`}
            >
              {formatDuration(min)}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-between gap-2">
        예약 시각
        <input
          type="time"
          aria-label={`${place.name} 예약 시각`}
          value={appt === undefined ? "" : `${String(Math.floor(appt / 60) % 24).padStart(2, "0")}:${String(appt % 60).padStart(2, "0")}`}
          onChange={(e) => {
            const [h, m] = e.target.value.split(":").map(Number);
            updatePlaceOptions(place.id, {
              appointmentMinutes: e.target.value ? h * 60 + m + ((appt ?? 0) >= 1440 ? 1440 : 0) : undefined,
            });
          }}
          className="rounded border border-zinc-200 bg-white p-1"
        />
      </label>
      {appt !== undefined && (
        <div className="flex justify-between">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={appt >= 1440}
              onChange={(e) => updatePlaceOptions(place.id, { appointmentMinutes: (appt % 1440) + (e.target.checked ? 1440 : 0) })}
            />
            다음 날 예약
          </label>
          <button onClick={() => updatePlaceOptions(place.id, { appointmentMinutes: undefined })} className="hover:text-red-500">
            예약 해제
          </button>
        </div>
      )}

      <label className="flex items-center justify-between gap-2">
        방문 후 준비·휴식
        <select
          value={place.bufferMinutes ?? 0}
          onChange={(e) => updatePlaceOptions(place.id, { bufferMinutes: Number(e.target.value) })}
          className="rounded border border-zinc-200 bg-white p-1"
        >
          {BUFFER_OPTIONS.map((m) => (
            <option key={m} value={m}>{m}분</option>
          ))}
        </select>
      </label>

      <MemoField id={place.id} memo={place.memo} />

      <div className="flex items-center justify-between gap-2 pt-1">
        {days.length > 1 ? (
          <select
            value=""
            onChange={(e) => {
              const idx = Number(e.target.value);
              if (!Number.isNaN(idx)) movePlaceToDay(place.id, idx);
            }}
            aria-label="다른 일차로 이동"
            className="cursor-pointer rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-500 outline-none hover:border-red-300 hover:text-red-500"
          >
            <option value="" disabled>Day 이동</option>
            {days.map((_, i) => (i === activeDayIndex ? null : <option key={i} value={i}>Day {i + 1}으로</option>))}
          </select>
        ) : (
          <span />
        )}
        <button
          onClick={() => removePlace(place.id)}
          className="flex items-center gap-1 rounded-full px-3 py-2 text-xs text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-500"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
          삭제
        </button>
      </div>
    </div>
  );
}

/** 일정 목록의 장소 한 칸. 접혀 있으면 읽기용 요약, 누르면 편집 패널을 펼친다. */
export default function PlaceCard({ place, block, isNext }: { place: Place; block: ScheduleBlock; isNext: boolean }) {
  const { updatePlaceOptions } = usePlaces();
  const { selectedPlaceId, selectSource, hoveredPlaceId, expandedKey, travelMode, select, hover, expand } = useUi();
  const fixed = !!place.lodgingRole;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: place.id,
    disabled: fixed || travelMode,
  });
  const ref = useRef<HTMLLIElement | null>(null);
  const open = expandedKey === place.id && !travelMode && !fixed;
  const selected = selectedPlaceId === place.id;
  const highlighted = selected || hoveredPlaceId === place.id;

  // 지도에서 고른 장소는 목록에서 보이게 스크롤
  useEffect(() => {
    if (selected && selectSource === "map") ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected, selectSource]);

  function handleClick() {
    select(place.id, "list");
    if (!travelMode && !fixed) expand(open ? null : place.id);
  }

  const late = block.lateMinutes ?? 0;
  const done = !!place.completed;
  const emphasized = travelMode && isNext;

  return (
    <li
      ref={(el) => {
        setNodeRef(el);
        ref.current = el;
      }}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      className="relative pb-2 pl-4"
    >
      <span
        className={`absolute top-3.5 -left-1.25 h-2.5 w-2.5 rounded-full border-2 bg-white ${
          done ? "border-zinc-300" : "border-red-400"
        }`}
      />
      <div
        role="button"
        tabIndex={0}
        aria-expanded={fixed || travelMode ? undefined : open}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            handleClick();
          }
        }}
        onMouseEnter={() => hover(place.id)}
        onMouseLeave={() => hover(null)}
        className={`cursor-pointer rounded-xl border px-3 py-2.5 transition-colors ${
          emphasized
            ? "border-zinc-900 bg-zinc-900 text-white"
            : fixed
              ? "border-blue-100 bg-blue-50"
              : highlighted
                ? "border-red-200 bg-white"
                : "border-zinc-100 bg-zinc-50 hover:border-zinc-200"
        } ${done && !emphasized ? "opacity-50" : ""}`}
      >
        <div className="flex items-center gap-2">
          {travelMode ? (
            <input
              type="checkbox"
              checked={done}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => updatePlaceOptions(place.id, { completed: e.target.checked })}
              aria-label={`${place.name} 방문 완료`}
              className="h-4 w-4 shrink-0"
            />
          ) : !fixed ? (
            <button
              {...attributes}
              {...listeners}
              onClick={(e) => e.stopPropagation()}
              className="-ml-2 flex h-7 w-6 shrink-0 cursor-grab touch-none items-center justify-center text-zinc-300 hover:text-zinc-500 active:cursor-grabbing"
              aria-label="드래그해서 순서 변경"
            >
              <GripVertical className="h-4 w-4" aria-hidden />
            </button>
          ) : null}
          <span className={`shrink-0 font-mono text-xs ${emphasized ? "text-zinc-300" : "text-zinc-400"}`}>
            {formatDayTime(block.start)}
          </span>
          {fixed ? (
            <BedDouble className="h-4 w-4 shrink-0 text-blue-700" aria-hidden />
          ) : (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
              {place.order}
            </span>
          )}
          <span className={`line-clamp-2 min-w-0 flex-1 text-sm leading-snug font-medium break-keep ${emphasized ? "text-white" : fixed ? "text-blue-900" : "text-zinc-800"} ${done && travelMode ? "line-through" : ""}`}>
            {place.name}
          </span>
          {fixed ? (
            <span className="shrink-0 text-xs text-blue-700">{place.lodgingRole === "start" ? "출발" : "복귀"}</span>
          ) : (
            <span className={`shrink-0 text-xs ${emphasized ? "text-zinc-300" : "text-zinc-400"}`}>{formatDuration(place.stayMinutes)}</span>
          )}
          {!fixed && !travelMode && (
            <ChevronRight className={`h-4 w-4 shrink-0 text-zinc-300 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden />
          )}
        </div>

        {/* 배지 슬롯 — 예약·휴식·메모 요약 (경고 배지는 여기에 더한다) */}
        {(place.appointmentMinutes !== undefined || !!block.bufferMinutes || place.memo) && (
          <div data-slot="badges" className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-6 text-xs">
            {place.appointmentMinutes !== undefined && (
              <span className={late ? "font-medium text-red-600" : emphasized ? "text-emerald-300" : "text-emerald-700"}>
                예약 {formatDayTime(place.appointmentMinutes)} · {late ? `${late}분 지각 예상` : `${block.waitMinutes ?? 0}분 여유`}
              </span>
            )}
            {!!block.bufferMinutes && <span className={emphasized ? "text-blue-300" : "text-blue-700"}>휴식 {block.bufferMinutes}분</span>}
            {place.memo && <span className={`min-w-0 max-w-full truncate ${emphasized ? "text-zinc-300" : "text-zinc-400"}`}>{place.memo}</span>}
          </div>
        )}

        {emphasized && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              updatePlaceOptions(place.id, { completed: true });
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white py-3 text-sm font-medium text-zinc-900"
          >
            <Check className="h-4 w-4" aria-hidden />
            {place.lodgingRole === "start" ? "출발 완료" : "방문 완료"}
          </button>
        )}

        {open && <PlaceEditor place={place} />}
      </div>
    </li>
  );
}
