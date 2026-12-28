import type { DayPlan, Place } from "./types";
import { distanceMeters } from "./engine/geo";

/** 기존 숙소 표식을 교체하고, 독립 ID의 출발·복귀 지점을 만든다. */
export function withLodging(day: DayPlan, lodging: Place): DayPlan {
  const visits = day.places.filter((p) => !p.lodgingRole && p.id !== lodging.id);
  const endpoint = (role: "start" | "end"): Place => ({
    id: crypto.randomUUID(), name: lodging.name, lat: lodging.lat, lng: lodging.lng,
    stayMinutes: 0, order: 0, lodgingRole: role,
  });
  const places = [endpoint("start"), ...visits, endpoint("end")].map((p, i) => ({ ...p, order: i + 1 }));
  const ids = new Set(places.map((p) => p.id));
  return { ...day, places, transits: day.transits.filter((t) => ids.has(t.fromId) && ids.has(t.toId)) };
}

export function withoutLodging(day: DayPlan): DayPlan {
  const places = day.places.filter((p) => !p.lodgingRole).map((p, i) => ({ ...p, order: i + 1 }));
  const ids = new Set(places.map((p) => p.id));
  return { ...day, places, transits: day.transits.filter((t) => ids.has(t.fromId) && ids.has(t.toId)) };
}

export function routeDistance(places: Place[]): number {
  return places.slice(1).reduce((sum, p, i) => sum + distanceMeters(places[i].lat, places[i].lng, p.lat, p.lng), 0);
}

/** 예약·완료·숙소·양 끝 지점 사이에서만 순서를 바꾼다. 최대 30곳, 2회 탐색. */
export function suggestOrder(input: Place[]) {
  let places = [...input];
  const beforeMeters = routeDistance(places);
  let afterMeters = beforeMeters;
  if (places.length > 30) return { places, beforeMeters, afterMeters };
  const fixed = (p: Place, i: number) => i === 0 || i === places.length - 1 ||
    p.appointmentMinutes !== undefined || p.completed || p.lodgingRole;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < places.length - 1; i++) {
      if (fixed(places[i], i)) continue;
      for (let j = i + 1; j < places.length - 1; j++) {
        if (fixed(places[j], j)) break;
        const candidate = [...places];
        [candidate[i], candidate[j]] = [candidate[j], candidate[i]];
        const meters = routeDistance(candidate);
        if (meters < afterMeters - 1) { places = candidate; afterMeters = meters; }
      }
    }
  }
  return { places: places.map((p, i) => ({ ...p, order: i + 1 })), beforeMeters, afterMeters };
}

export function formatDayTime(minutes: number): string {
  const days = Math.floor(minutes / 1440);
  return `${days ? `+${days}일 ` : ""}${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** 체류·이동 시간 표기 — 45분 / 1시간 / 1시간 30분 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}분`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

/** 루트 날짜 표기 — "YYYY-MM-DD" → 2026.12.30 */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${y}.${m}.${d}`;
}

/** 일차 날짜 표기 — "YYYY-MM-DD" → 12/30(수) */
export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const weekday = "일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}/${d}(${weekday})`;
}
