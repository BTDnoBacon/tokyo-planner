"use client";

import { useEffect, useRef } from "react";
import { usePlaces } from "@/lib/places-context";
import { useTravelDate } from "@/lib/use-travel-date";
import { autoMode, computeSegment } from "@/lib/segment-calc";
import { scheduledSegments, nextScheduledCalculation } from "@/lib/schedule";

/** 실제 출발 시각으로 앞 구간부터 계산한다. 일정 변경 시 진행 중 결과는 폐기한다. */
export default function AutoTransit() {
  const {
    places, transits, startHour, activeDayIndex, planGeneration, draftLoaded,
    setSegmentForDay, setTransitSteps, setTransitPaths,
  } = usePlaces();
  const travelDate = useTravelDate();
  const schedules = useRef(new Map<number, Map<string, string>>());

  // 불러온 플랜의 수동 시간·선택 경로는 그대로 두고 새 출발 조건의 기준점으로 삼는다.
  useEffect(() => {
    schedules.current.clear();
  }, [planGeneration]);

  useEffect(() => {
    if (!draftLoaded) return;
    let previous = schedules.current.get(activeDayIndex);
    if (!previous) {
      previous = new Map();
      schedules.current.set(activeDayIndex, previous);
    }
    const segment = nextScheduledCalculation(
      scheduledSegments(places, transits, startHour, travelDate), previous,
    );
    if (!segment) return;

    let cancelled = false;
    const day = activeDayIndex;
    const history = previous;
    const mode = segment.transit?.mode ?? autoMode(segment.from, segment.to);
    void computeSegment(mode, segment.from, segment.to, segment.departureMinutes / 60, travelDate)
      .then((result) => {
        // 일차·순서·체류·수동 입력·플랜 교체 후 도착한 결과는 상태와 캐시에 쓰지 않는다.
        if (cancelled || !result.ok) return;
        history.set(segment.key, segment.signature);
        setSegmentForDay(day, segment.from.id, segment.to.id, result.data.mode, result.data.minutes);
        setTransitSteps(segment.from.id, segment.to.id, result.data.steps ?? null, day);
        setTransitPaths(segment.from.id, segment.to.id, result.data.paths ?? null, day);
        // 상태 반영 후 effect가 다음 구간의 새 출발 시각으로 이어간다.
      });
    // 실패 시 상태를 변경하지 않아 자동 재시도 루프가 생기지 않는다.
    return () => { cancelled = true; };
  }, [places, transits, startHour, travelDate, activeDayIndex, planGeneration, draftLoaded,
    setSegmentForDay, setTransitSteps, setTransitPaths]);

  return null;
}
