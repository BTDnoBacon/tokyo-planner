"use client";

import { formatDate } from "@/lib/day-tools";
import { useState } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";
import { useRoutes } from "@/lib/routes-context";
import { usePlaces } from "@/lib/places-context";
import { useUi } from "@/lib/ui-context";

import Itinerary from "@/components/itinerary/itinerary";
import DayOverview from "@/components/itinerary/day-overview";
import DayTabs from "@/components/day-tabs";
import ShareButton from "@/components/share-button";
import BottomSheet, { type SheetSnap } from "@/components/bottom-sheet";
import NextUp from "@/components/next-up";
import RouteSheet from "@/components/route-sheet";

export default function Sidebar() {
  // 모바일 바텀시트 스냅 (데스크톱에서는 무시됨)
  const [snap, setSnap] = useState<SheetSnap>("peek");
  const [routesOpen, setRoutesOpen] = useState(false);
  const { setActiveRouteId, routes, activeRouteId } = useRoutes();
  const { clearAll } = usePlaces();
  const { selectedPlaceId, selectSource, overview } = useUi();
  // 지도에서 핀을 고르면 접힌 시트를 올려 해당 카드를 보여준다 (모바일)
  const [lastMapPick, setLastMapPick] = useState<string | null>(null);
  const mapPick = selectSource === "map" ? selectedPlaceId : null;
  if (mapPick !== lastMapPick) {
    setLastMapPick(mapPick);
    if (mapPick && snap === "peek") setSnap("half");
  }
  const activeRoute = routes.find((r) => r.id === activeRouteId) ?? null;

  function handleNewRoute() {
    setActiveRouteId(null);
    clearAll();
  }

  const header = (
    <>
      {/* 앱 헤더 — 모바일에서는 타이틀 대신 활성 루트를 보여준다 (peek 요약이 그 자리를 쓴다) */}
      {/* 모바일은 한 줄(루트명 + 버튼), 데스크톱은 타이틀 아래 버튼 줄 */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-2.5 md:flex-col md:items-stretch md:gap-2.5 md:px-5 md:py-4">
        <div className="min-w-0">
          <h1 className="hidden text-lg font-semibold tracking-tight whitespace-nowrap md:block">
            Tokyo Planner
          </h1>
          {activeRoute ? (
            <div className="flex items-center gap-1.5 md:mt-1.5">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400" />
              <p className="truncate text-xs text-zinc-500">
                <span className="font-medium text-zinc-700">{activeRoute.name}</span>
                <span className="mx-1 text-zinc-300">·</span>
                {formatDate(activeRoute.date)}
              </p>
            </div>
          ) : (
            <p className="truncate text-xs text-zinc-400 md:hidden">저장되지 않은 플랜</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 md:justify-start">
          <Link
            href="/trips"
            aria-label="여행기 둘러보기"
            title="여행기 둘러보기"
            className="rounded-full border border-zinc-200 p-1.5 text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-700"
          >
            <Compass className="h-3.5 w-3.5" />
          </Link>
          <ShareButton />
          <button
            onClick={() => setRoutesOpen(true)}
            className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-700"
          >
            루트
          </button>
          <button
            onClick={handleNewRoute}
            className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-700"
          >
            + 새 루트
          </button>
        </div>
      </div>

      {/* 일차 탭 */}
      <DayTabs onMenuOpen={() => setSnap("full")} />
    </>
  );

  return (
    <>
      <BottomSheet snap={snap} onSnapChange={setSnap} peek={<NextUp />} header={header}>
        <div className="px-4 py-3">
          {overview ? <DayOverview /> : <Itinerary />}
        </div>
      </BottomSheet>

      <RouteSheet open={routesOpen} onClose={() => setRoutesOpen(false)} />
    </>
  );
}
