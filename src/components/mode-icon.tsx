import { CarTaxiFront, Footprints, TrainFront } from "lucide-react";
import type { TransportMode } from "@/lib/types";

/** 이동 수단 라벨 — 화면 전체에서 이 정의 하나만 쓴다 */
export const MODE_TEXT: Record<TransportMode, string> = {
  walk: "도보",
  transit: "전철",
  taxi: "택시",
};

const ICONS = { walk: Footprints, transit: TrainFront, taxi: CarTaxiFront } as const;

export default function ModeIcon({ mode, className = "h-4 w-4" }: { mode: TransportMode; className?: string }) {
  const Icon = ICONS[mode];
  return <Icon className={className} aria-hidden />;
}
