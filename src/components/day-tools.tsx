"use client";

import { useState } from "react";
import { usePlaces } from "@/lib/places-context";
import { suggestOrder } from "@/lib/day-tools";

export default function DayTools() {
  const { places, setLodging, clearLodging, applyOrder } = usePlaces();
  const [lodgingId, setLodgingId] = useState("");
  const [allDays, setAllDays] = useState(false);
  const [preview, setPreview] = useState<ReturnType<typeof suggestOrder> | null>(null);
  const [source, setSource] = useState("");
  const fingerprint = JSON.stringify(places);
  const current = source === fingerprint ? preview : null;
  if (!places.length) return null;
  return (
    <details className="mb-3 rounded-xl border border-zinc-200 p-3 text-xs text-zinc-600">
      <summary className="cursor-pointer font-medium text-zinc-800">숙소·방문 순서 설정</summary>
      <div className="mt-3 space-y-3">
        <p>지도에서 숙소를 장소로 추가한 뒤 선택하세요.</p>
        <select aria-label="숙소로 사용할 장소" value={places.some((p) => p.id === lodgingId) ? lodgingId : ""}
          onChange={(e) => setLodgingId(e.target.value)} className="w-full rounded border border-zinc-200 bg-white p-2">
          <option value="">숙소 선택</option>
          {places.filter((p) => p.lodgingRole !== "end").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <label className="flex items-center gap-2"><input type="checkbox" checked={allDays} onChange={(e) => setAllDays(e.target.checked)} /> 모든 일차에 같은 숙소 적용</label>
        <div className="flex gap-2">
          <button disabled={!places.some((p) => p.id === lodgingId)} onClick={() => setLodging(lodgingId, allDays)}
            className="rounded bg-blue-600 px-3 py-2 text-white disabled:opacity-40">숙소 왕복 적용</button>
          {places.some((p) => p.lodgingRole) && <button onClick={clearLodging} className="rounded border px-2">이 일차 숙소 해제</button>}
        </div>
        <div className="border-t border-zinc-100 pt-3">
          <button disabled={places.length < 4 || places.length > 30} onClick={() => { setPreview(suggestOrder(places)); setSource(fingerprint); }}
            className="rounded border border-zinc-200 px-3 py-2 disabled:opacity-40">방문 순서 제안</button>
          <p className="mt-2 text-zinc-500">4~30곳 지원. 출발·도착·예약·방문 완료 지점을 유지하며 직선거리를 줄입니다.</p>
          {current && (current.beforeMeters - current.afterMeters > 1 ? <div className="mt-2 space-y-2">
            <p className="font-medium text-emerald-700">직선거리 약 {((current.beforeMeters - current.afterMeters) / 1000).toFixed(1)}km 감소</p>
            <p>{current.places.map((p) => p.name).join(" → ")}</p>
            <p>실제 전철 이동 시간은 다를 수 있습니다. 적용 후 경로를 다시 계산합니다.</p>
            <button onClick={() => { applyOrder(current.places.map((p) => p.id)); setPreview(null); }}
              className="rounded bg-zinc-800 px-3 py-2 text-white">이 순서 적용</button>
          </div> : <p className="mt-2">고정 지점을 유지하면서 더 짧아지는 순서를 찾지 못했습니다.</p>)}
        </div>
      </div>
    </details>
  );
}
