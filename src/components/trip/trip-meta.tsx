import { TRIP_KIND_LABEL, type CuratedTrip } from "@/lib/trips";

/** 여행기 종류 배지와 "N일 · 장소 N곳" — 둘러보기 카드와 여행기 머리가 함께 쓴다 */
export default function TripMeta({ trip }: { trip: CuratedTrip }) {
  const placeCount = trip.days.reduce((sum, d) => sum + d.places.length, 0);
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="rounded-full bg-zinc-900 px-2 py-0.5 font-medium text-white">{TRIP_KIND_LABEL[trip.kind]}</span>
      <span className="text-zinc-400">{trip.days.length}일 · 장소 {placeCount}곳</span>
    </div>
  );
}
