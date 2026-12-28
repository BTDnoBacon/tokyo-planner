/**
 * 추천 여행기 — 사용자가 직접 쓴 정적 콘텐츠(src/content/trips).
 * 여행기 화면은 이것을 읽기 전용으로 보여 주고, "내 일정으로 가져오기"는 DayPlan으로 바꿔 편집기에 넘긴다.
 */
import type { DayPlan } from "./types";
import firstTokyo from "../content/trips/first-tokyo";
import bayside from "../content/trips/ginza-bayside";
import westside from "../content/trips/west-neighborhoods";

export interface TripPlace {
  name: string;
  lat: number;
  lng: number;
  stayMinutes: number;
  /** 여행기에 보이는 한두 줄 — 가져오면 장소 메모가 된다. 영업시간·가격처럼 바뀌는 숫자는 쓰지 않는다 */
  note?: string;
  /** 이 장소로 오는 이동. 없으면 편집기와 같은 거리 기준(autoMode) */
  mode?: "walk" | "transit";
}

export interface TripDay {
  name: string;
  intro?: string;
  places: TripPlace[];
}

export interface CuratedTrip {
  slug: string;
  title: string;
  summary: string;
  /** recommended: 미리 찾아 추천하는 코스 / visited: 직접 다녀온 여행 */
  kind: "recommended" | "visited";
  tags: string[];
  startHour: number;
  days: TripDay[];
}

export const TRIP_KIND_LABEL: Record<CuratedTrip["kind"], string> = {
  recommended: "추천 코스",
  visited: "다녀온 여행",
};

export const TRIPS: CuratedTrip[] = [firstTokyo, bayside, westside];

export function getTrip(slug: string): CuratedTrip | undefined {
  return TRIPS.find((t) => t.slug === slug);
}

/** 여행기 → 편집기 일정. 이동 구간은 비워 둔다 (여행기 화면·편집기가 각자 계산) */
export function tripToDays(trip: CuratedTrip): DayPlan[] {
  return trip.days.map((day) => ({
    name: day.name,
    places: day.places.map((p, i) => ({
      id: crypto.randomUUID(),
      name: p.name,
      lat: p.lat,
      lng: p.lng,
      stayMinutes: p.stayMinutes,
      order: i + 1,
      ...(p.note ? { memo: p.note } : {}),
    })),
    transits: [],
  }));
}
