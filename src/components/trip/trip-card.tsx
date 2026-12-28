import Link from "next/link";
import type { CuratedTrip } from "@/lib/trips";
import TripMeta from "./trip-meta";

/** 둘러보기 화면의 여행기 카드 */
export default function TripCard({ trip }: { trip: CuratedTrip }) {
  return (
    <Link
      href={`/trips/${trip.slug}`}
      className="group flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-400"
    >
      <TripMeta trip={trip} />
      <h2 className="mt-3 text-lg font-semibold tracking-tight text-zinc-900 group-hover:underline">{trip.title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{trip.summary}</p>
      <ol className="mt-4 space-y-1 border-t border-zinc-100 pt-3 text-xs text-zinc-500">
        {trip.days.map((day, i) => (
          <li key={i} className="flex gap-2">
            <span className="w-10 shrink-0 font-medium text-zinc-400">Day {i + 1}</span>
            <span className="truncate">{day.name}</span>
          </li>
        ))}
      </ol>
      {trip.tags.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
          {trip.tags.map((tag) => (
            <span key={tag} className="rounded-full border border-zinc-200 px-2 py-0.5 text-[11px] text-zinc-500">#{tag}</span>
          ))}
        </div>
      )}
    </Link>
  );
}
