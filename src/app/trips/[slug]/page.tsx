import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTrip, TRIP_KIND_LABEL, TRIPS } from "@/lib/trips";
import { buildTripTimeline, referenceWeekday } from "@/lib/trip-timeline";
import { computeTripSegment } from "@/lib/trip-timeline-server";
import { buildSchedule, segmentSignature } from "@/lib/schedule";
import { transitGuide } from "@/lib/segment-summary";
import { formatDayTime, formatDuration, formatShortDate } from "@/lib/day-tools";
import type { DayPlan } from "@/lib/types";
import TransitGuide from "@/components/itinerary/transit-guide";
import ImportButton from "@/components/trip/import-button";

// 여행기는 빌드 때 만든다 — 이동 구간은 그때 서버 엔진으로 계산한다
export const dynamicParams = false;

export function generateStaticParams() {
  return TRIPS.map((trip) => ({ slug: trip.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const trip = getTrip((await params).slug);
  return trip ? { title: `${trip.title} · Tokyo Planner`, description: trip.summary } : {};
}

function mapLink(lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

function DayTimeline({ day, startHour, travelDate }: { day: DayPlan; startHour: number; travelDate: string }) {
  const { blocks } = buildSchedule(day.places, day.transits, startHour);
  return (
    <ol className="mt-4">
      {blocks.map((block) => {
        if (block.type === "place") {
          const place = day.places[block.placeIndex!];
          return (
            <li key={block.key} className="flex gap-3">
              <span className="w-11 shrink-0 pt-0.5 font-mono text-xs text-zinc-500">{formatDayTime(block.start)}</span>
              <div className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-medium text-zinc-900">{place.name}</h3>
                  <span className="shrink-0 text-xs text-zinc-400">{formatDuration(place.stayMinutes)}</span>
                </div>
                {place.memo && <p className="mt-1 text-sm leading-relaxed text-zinc-600">{place.memo}</p>}
                <a
                  href={mapLink(place.lat, place.lng)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs text-zinc-500 underline underline-offset-2 hover:text-zinc-800"
                >
                  구글 지도에서 보기
                </a>
              </div>
            </li>
          );
        }
        const from = day.places.find((p) => p.id === block.fromId)!;
        const to = day.places.find((p) => p.id === block.toId)!;
        const transit = day.transits.find((t) => t.fromId === from.id && t.toId === to.id);
        const rows = transitGuide(transit, block.start, segmentSignature(block.start, travelDate, from, to));
        return (
          <li key={block.key} className="flex gap-3 py-2">
            <span className="w-11 shrink-0" />
            <div className="flex min-w-0 flex-1 border-l-2 border-dashed border-zinc-200 py-1 pl-4">
              <TransitGuide rows={rows} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default async function TripPage({ params }: Props) {
  const trip = getTrip((await params).slug);
  if (!trip) notFound();
  const travelDate = referenceWeekday(new Date());
  const days = await buildTripTimeline(trip, computeTripSegment, travelDate);
  // 편집기는 여행 날짜로 다시 계산하므로 경로 단계는 넘기지 않는다
  const importDays: DayPlan[] = days.map((day) => ({
    ...day,
    transits: day.transits.map(({ fromId, toId, mode, minutes }) => ({ fromId, toId, mode, minutes })),
  }));
  const placeCount = trip.days.reduce((sum, d) => sum + d.places.length, 0);

  return (
    <div className="min-h-dvh">
      <header className="mx-auto max-w-2xl px-5 pt-6">
        <Link href="/trips" className="text-xs text-zinc-500 hover:text-zinc-900">← 여행기 둘러보기</Link>
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-32">
        <section className="pt-8">
          <div className="flex items-center gap-2 text-[11px]">
            <span className="rounded-full bg-zinc-900 px-2 py-0.5 font-medium text-white">{TRIP_KIND_LABEL[trip.kind]}</span>
            <span className="text-zinc-400">{trip.days.length}일 · 장소 {placeCount}곳</span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold leading-tight tracking-tight md:text-3xl">{trip.title}</h1>
          <p className="mt-2 leading-relaxed text-zinc-600">{trip.summary}</p>
          <p className="mt-4 rounded-lg bg-zinc-100 px-3 py-2 text-xs leading-relaxed text-zinc-500">
            전철 시각은 {formatShortDate(travelDate)} 평일 시간표로 계산한 예시예요. 내 일정으로 가져오면 여행 날짜로 다시 계산합니다.
          </p>
        </section>

        {days.map((day, i) => (
          <section key={i} className="mt-10">
            <h2 className="text-lg font-semibold tracking-tight">
              <span className="mr-2 text-zinc-400">Day {i + 1}</span>
              {day.name}
            </h2>
            {trip.days[i].intro && <p className="mt-1 text-sm text-zinc-600">{trip.days[i].intro}</p>}
            <DayTimeline day={day} startHour={trip.startHour} travelDate={travelDate} />
          </section>
        ))}
      </main>
      <div className="fixed inset-x-0 bottom-0 border-t border-zinc-200 bg-white/90 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          <p className="hidden text-sm text-zinc-500 md:block">가져온 뒤 장소·순서·시간을 마음대로 고칠 수 있어요.</p>
          <ImportButton days={importDays} startHour={trip.startHour} name={trip.title} />
        </div>
      </div>
    </div>
  );
}
