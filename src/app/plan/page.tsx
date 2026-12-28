import { Suspense } from "react";
import type { Metadata } from "next";
import { PlacesProvider } from "@/lib/places-context";
import { RoutesProvider } from "@/lib/routes-context";
import { UiProvider } from "@/lib/ui-context";
import WeatherWidget from "@/components/weather-widget";
import CurrencyWidget from "@/components/currency-widget";
import WidgetSummary from "@/components/widget-summary";
import MapWidgets from "@/components/map-widgets";
import MapViewDynamic from "@/components/map-view-dynamic";
import Sidebar from "@/components/sidebar";
import AutoTransit from "@/components/auto-transit";
import SharedPlanLoader from "@/components/shared-plan-loader";

function WidgetSkeleton() {
  return <div className="rounded-xl bg-white/80 border border-zinc-100 px-4 py-3 text-xs text-zinc-400 w-full">불러오는 중...</div>;
}

export const metadata: Metadata = { title: "내 일정 · Tokyo Planner" };

export default function Plan() {
  return (
    <RoutesProvider>
      <PlacesProvider>
        <UiProvider>
          <AutoTransit />
          <SharedPlanLoader />
          {/* 모바일: 지도 전체 화면 + 플래너 바텀시트 / 데스크톱: 좌측 사이드바 */}
          <div className="relative h-dvh overflow-hidden md:flex">
            {/* 모바일: 접힌 시트(PEEK_HEIGHT=88px) 위까지만 지도 — 구글 로고·컨트롤이 가려지지 않게 */}
            <main className="absolute inset-x-0 top-0 bottom-22 md:relative md:inset-auto md:flex-1">
              <MapViewDynamic />
              {/* 지도 우측 상단 위젯 — 모바일에서는 요약 pill로 접힌다 */}
              <MapWidgets
                summary={
                  <Suspense fallback={<span className="text-zinc-400">불러오는 중</span>}>
                    <WidgetSummary />
                  </Suspense>
                }
              >
                <Suspense fallback={<WidgetSkeleton />}>
                  <WeatherWidget />
                </Suspense>
                <Suspense fallback={<WidgetSkeleton />}>
                  <CurrencyWidget />
                </Suspense>
              </MapWidgets>
            </main>
            <Sidebar />
          </div>
        </UiProvider>
      </PlacesProvider>
    </RoutesProvider>
  );
}
