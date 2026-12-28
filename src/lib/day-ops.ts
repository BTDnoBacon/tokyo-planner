import type { DayPlan, Place } from "./types";

const renumber = (places: Place[]) => places.map((p, i) => ({ ...p, order: i + 1 }));

/** 일차에서 장소를 지운다 — 연결 구간도 지우고 순서를 다시 매긴다. 일차 이름 등 나머지는 그대로 */
export function removePlaceFromDay(day: DayPlan, placeId: string): DayPlan {
  return {
    ...day,
    places: renumber(day.places.filter((p) => p.id !== placeId)),
    transits: day.transits.filter((t) => t.fromId !== placeId && t.toId !== placeId),
  };
}

/**
 * 장소를 toDay의 toIndex 자리로 옮긴다. 위치는 시작 숙소 뒤·끝 숙소 앞으로 맞춘다.
 * 다른 일차로 가면 원래 일차의 연결 구간을 지우고, 같은 일차 안에서는 순서만 바꾼다(재정렬과 같음).
 * 숙소 장소는 숙소 설정이 관리하므로 옮기지 않는다.
 */
export function movePlace(days: DayPlan[], placeId: string, toDay: number, toIndex: number): DayPlan[] {
  const fromDay = days.findIndex((d) => d.places.some((p) => p.id === placeId));
  if (fromDay < 0 || toDay < 0 || toDay >= days.length) return days;
  const moved = days[fromDay].places.find((p) => p.id === placeId)!;
  if (moved.lodgingRole) return days;

  return days.map((day, i) => {
    if (i !== fromDay && i !== toDay) return day;
    if (i !== toDay) return removePlaceFromDay(day, placeId);
    const rest = day.places.filter((p) => p.id !== placeId);
    const transits = day.transits;
    const min = rest.filter((p) => p.lodgingRole === "start").length;
    const max = rest.length - rest.filter((p) => p.lodgingRole === "end").length;
    const at = Math.min(max, Math.max(min, toIndex));
    return { ...day, places: renumber([...rest.slice(0, at), moved, ...rest.slice(at)]), transits };
  });
}

/** 일차 순서 변경 — 활성 일차는 같은 일차를 따라간다 */
export function reorderDays(days: DayPlan[], activeDayIndex: number, from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= days.length || to >= days.length) {
    return { days, activeDayIndex };
  }
  const order = days.map((_, i) => i);
  const [taken] = order.splice(from, 1);
  order.splice(to, 0, taken);
  return { days: order.map((i) => days[i]), activeDayIndex: order.indexOf(activeDayIndex) };
}

/** 일차 이름 — 앞뒤 공백을 지우고, 비우면 이름을 없앤다 */
export function renameDay(days: DayPlan[], index: number, name: string): DayPlan[] {
  const trimmed = name.trim();
  return days.map((day, i) => {
    if (i !== index) return day;
    const next: DayPlan = { ...day };
    if (trimmed) next.name = trimmed;
    else delete next.name;
    return next;
  });
}
