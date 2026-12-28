import Link from "next/link";
import { TRIPS } from "@/lib/trips";
import TripCard from "@/components/trip/trip-card";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "여행기 둘러보기 · Tokyo Planner" };

export default function Browse() {
  return (
    <div className="min-h-dvh overflow-y-auto">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 pt-8 md:pt-12">
        <span className="text-sm font-semibold tracking-tight">Tokyo Planner</span>
        <Link
          href="/"
          className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-900"
        >
          내 일정 열기
        </Link>
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-16">
        <section className="pt-10 pb-8 md:pt-16 md:pb-12">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
            이런 도쿄 여행은 어때요?
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-600 md:text-base">
            동선과 전철 환승까지 짜 둔 여행기를 읽어 보고, 마음에 들면 내 일정으로 가져와 고쳐 쓰세요.
          </p>
        </section>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TRIPS.map((trip) => (
            <TripCard key={trip.slug} trip={trip} />
          ))}
        </div>
        <p className="mt-10 text-sm text-zinc-500">
          처음부터 짜고 싶다면{" "}
          <Link href="/" className="font-medium text-zinc-900 underline underline-offset-4">
            빈 일정으로 시작
          </Link>
          하세요.
        </p>
      </main>
    </div>
  );
}
