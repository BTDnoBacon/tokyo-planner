import { isProvisional, segmentMinutes } from "./schedule";
import { serviceDayOffset } from "./engine/service-day";
import type { Transit, TransportMode } from "./types";

/** 접힌 이동 줄 하나 — 승차 구간마다 한 줄, 그 밖의 이동은 모드 이름 한 줄 */
export type GuideRow =
  | {
      kind: "ride";
      line: string;
      color?: string;
      from?: string;
      to?: string;
      minutes: number;
      /** 열차 출발 시각(일정 기준 분). 지금 일정 조건으로 계산된 단계일 때만 */
      departMinutes?: number;
      /** 이 승차 앞의 도보(분) — 접근 도보 또는 환승 도보 */
      walkBefore?: number;
      /** 마지막 승차 뒤 도보(분) */
      walkAfter?: number;
    }
  | { kind: "mode"; mode: TransportMode; minutes: number; provisional: boolean };

/**
 * 이동 구간을 환승 안내 줄로. 시각은 엔진이 준 단계 시각만 쓰고,
 * 단계를 만든 출발 조건(stepsSignature)이 지금 조건과 다르면 숨긴다.
 */
export function transitGuide(transit: Transit | undefined, departureMinutes: number, currentSignature: string): GuideRow[] {
  if (isProvisional(transit)) {
    return [{ kind: "mode", mode: "transit", minutes: segmentMinutes(transit), provisional: true }];
  }
  const t = transit!;
  const rides: GuideRow[] = [];
  if (t.mode === "transit") {
    const timed = t.stepsSignature !== undefined && t.stepsSignature === currentSignature;
    let walk = 0;
    for (const step of t.steps ?? []) {
      if (step.type === "walk") {
        walk += step.minutes;
        continue;
      }
      rides.push({
        kind: "ride", line: step.lineName, color: step.color, from: step.fromStation, to: step.toStation,
        minutes: step.minutes,
        departMinutes: timed && step.departSecs !== undefined ? engineSecsToMinutes(departureMinutes, step.departSecs) : undefined,
        walkBefore: walk > 0 ? walk : undefined,
      });
      walk = 0;
    }
    const last = rides[rides.length - 1];
    if (last?.kind === "ride" && walk > 0) last.walkAfter = walk;
  }
  return rides.length > 0 ? rides : [{ kind: "mode", mode: t.mode, minutes: t.minutes, provisional: false }];
}

/**
 * 구간 출발 시각(일정 기준 분)에 대응하는 엔진 서비스일 기준 초.
 * 엔진은 04시 전 출발을 전날 서비스일의 24시+로 다룬다.
 */
export function engineBaseSecs(departureMinutes: number): number {
  return departureMinutes * 60 - serviceDayOffset(departureMinutes * 60) * 86400;
}

/** 엔진이 돌려준 서비스일 기준 초를 일정 기준 분으로 (화면 표시용) */
export function engineSecsToMinutes(departureMinutes: number, secs: number): number {
  return departureMinutes + Math.floor((secs - engineBaseSecs(departureMinutes)) / 60);
}
