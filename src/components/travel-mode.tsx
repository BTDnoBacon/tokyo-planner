"use client";

import { usePlaces } from "@/lib/places-context";
import { buildSchedule } from "@/lib/schedule";
import { formatDayTime } from "@/lib/day-tools";

export default function TravelMode() {
  const { places, transits, startHour, activeDayIndex, updatePlaceOptions } = usePlaces();
  const nextIndex = places.findIndex((p) => !p.completed);
  const current = places[nextIndex];
  const following = places[nextIndex + 1];
  const schedule = buildSchedule(places, transits, startHour);
  const block = schedule.blocks.find((b) => b.type === "place" && b.key === current?.id);
  const transit = transits.find((t) => t.fromId === current?.id && t.toId === following?.id);
  if (!places.length) return <p className="py-6 text-center text-sm text-zinc-500">먼저 장소를 추가하세요.</p>;
  return <div className="space-y-4">
    <p className="text-xs text-zinc-500">Day {activeDayIndex + 1} · {places.filter((p) => p.completed).length}/{places.length} 완료 · 계획 시각 기준</p>
    {current ? <section className="space-y-3 rounded-2xl bg-zinc-900 p-5 text-white">
      <p className="text-sm text-zinc-300">다음 방문</p>
      <h2 className="text-xl font-semibold">{current.name}</h2>
      <p>{block && `${formatDayTime(block.start)}–${formatDayTime(block.end)}`}</p>
      {current.appointmentMinutes !== undefined && <p className="text-sm">예약 {formatDayTime(current.appointmentMinutes)}{block?.lateMinutes ? ` · 예상 ${block.lateMinutes}분 지각` : ""}</p>}
      {current.memo && <p className="text-sm text-zinc-300">{current.memo}</p>}
      <button onClick={() => updatePlaceOptions(current.id, { completed: true })} className="w-full rounded-xl bg-white py-3 font-medium text-zinc-900">{current.lodgingRole === "start" ? "출발 완료" : "방문 완료"}</button>
      {following && <p className="text-sm text-zinc-300">다음 이동 → {following.name}<br />{transit ? `${transit.mode === "walk" ? "도보" : transit.mode === "taxi" ? "택시" : "전철"} ${transit.minutes}분` : "이동 시간 계산 대기"}</p>}
    </section> : <p className="rounded-xl bg-emerald-50 p-5 font-medium text-emerald-800">이 일차의 방문을 모두 마쳤어요.</p>}
    <ul className="space-y-2">{places.map((p) => <li key={p.id}>
      <label className="flex items-center gap-3 rounded-xl border border-zinc-200 p-3 text-sm">
        <input type="checkbox" checked={!!p.completed} onChange={(e) => updatePlaceOptions(p.id, { completed: e.target.checked })} />
        <span className={p.completed ? "text-zinc-400 line-through" : "text-zinc-800"}>{p.name}</span>
      </label>
    </li>)}</ul>
    <p className="text-xs text-zinc-500">완료 기록은 자동 저장됩니다. 체크를 해제하면 다시 방문 대상으로 표시됩니다.</p>
  </div>;
}
