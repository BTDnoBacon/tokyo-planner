"use client";

import { useState } from "react";
import { useRoutes } from "@/lib/routes-context";
import { usePlaces } from "@/lib/places-context";

function formatDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-");
  return `${y}.${m}.${d}`;
}
import PlaceList from "@/components/place-list";
import Timeline from "@/components/timeline";
import DayTabs from "@/components/day-tabs";
import ShareButton from "@/components/share-button";
import BottomSheet, { type SheetSnap } from "@/components/bottom-sheet";
import NextUp from "@/components/next-up";
import RouteSheet from "@/components/route-sheet";

import DayTools from "./day-tools";
import TravelMode from "./travel-mode";

type Tab = "장소" | "타임라인" | "여행 중";

const TABS: Tab[] = ["장소", "타임라인", "여행 중"];

export default function Sidebar() {
  const [tab, setTab] = useState<Tab>("장소");
  // 모바일 바텀시트 스냅 (데스크톱에서는 무시됨)
  const [snap, setSnap] = useState<SheetSnap>("peek");
  const [routesOpen, setRoutesOpen] = useState(false);
  const { setActiveRouteId, routes, activeRouteId } = useRoutes();
  const { clearAll } = usePlaces();
  const activeRoute = routes.find((r) => r.id === activeRouteId) ?? null;

  function handleNewRoute() {
    setActiveRouteId(null);
    clearAll();
  }

  function handleTabClick(next: Tab) {
    setTab(next);
    // 모바일에서만: 접힌 상태에서 탭을 누르면 펼침 (데스크톱 클릭이 상태를 오염시키지 않게)
    if (window.matchMedia("(max-width: 767px)").matches && snap === "peek") setSnap("half");
  }

  const header = (
    <>
      {/* 앱 헤더 — 모바일에서는 타이틀 대신 활성 루트를 보여준다 (peek 요약이 그 자리를 쓴다) */}
      {/* 모바일은 한 줄(루트명 + 버튼), 데스크톱은 타이틀 아래 버튼 줄 */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-4 py-2.5 md:flex-col md:items-stretch md:gap-2.5 md:px-5 md:py-4">
        <div className="min-w-0">
          <h1 className="hidden text-lg font-semibold tracking-tight whitespace-nowrap md:block">
            🗼 Tokyo Planner
          </h1>
          {activeRoute ? (
            <div className="flex items-center gap-1.5 md:mt-1.5">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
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
          <ShareButton />
          <button
            onClick={() => setRoutesOpen(true)}
            className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs text-zinc-500 transition-colors hover:border-red-300 hover:text-red-500"
          >
            루트
          </button>
          <button
            onClick={handleNewRoute}
            className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs text-zinc-500 transition-colors hover:border-red-300 hover:text-red-500"
          >
            + 새 루트
          </button>
        </div>
      </div>

      {/* 탭 */}
      <div className="flex border-b border-zinc-100">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => handleTabClick(t)}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${
              tab === t
                ? "-mb-px border-b-2 border-zinc-800 text-zinc-900"
                : "text-zinc-400 hover:text-zinc-600"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* 일차 탭 */}
      <DayTabs />
    </>
  );

  return (
    <>
      <BottomSheet snap={snap} onSnapChange={setSnap} peek={<NextUp />} header={header}>
        <div className="px-4 py-3">
          {tab === "장소" ? (
            <>
              <p className="mb-2 text-xs font-medium tracking-wider text-zinc-400 uppercase">장소 목록</p>
              <DayTools />
              <PlaceList />
            </>
          ) : tab === "여행 중" ? (
            <TravelMode />
          ) : (
            <Timeline />
          )}
        </div>
      </BottomSheet>

      <RouteSheet open={routesOpen} onClose={() => setRoutesOpen(false)} />
    </>
  );
}
