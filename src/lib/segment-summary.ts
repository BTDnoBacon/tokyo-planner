import { PROVISIONAL_TRANSIT_MINUTES } from "./schedule";
import type { Transit, TransitStep, TransportMode } from "./types";

export interface SegmentSummary {
  mode: TransportMode;
  minutes: number;
  /** 아직 계산 전이라 임시 시간을 쓰는 구간 */
  provisional: boolean;
  /** 탄 노선 표시명 (엔진이 정한 lineName 그대로, 연속 중복 제거) */
  lines: string[];
}

/** 접힌 이동 행 한 줄에 필요한 값 */
export function summarizeSegment(transit: Transit | undefined, steps: TransitStep[] | null): SegmentSummary {
  const lines: string[] = [];
  for (const step of steps ?? []) {
    if (step.type === "train" && lines[lines.length - 1] !== step.lineName) lines.push(step.lineName);
  }
  return {
    mode: transit?.mode ?? "walk",
    minutes: transit?.minutes ?? PROVISIONAL_TRANSIT_MINUTES,
    provisional: !transit,
    lines,
  };
}
