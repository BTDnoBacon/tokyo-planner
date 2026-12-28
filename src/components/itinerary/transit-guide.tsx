import type { GuideRow } from "@/lib/segment-summary";
import { formatDayTime } from "@/lib/day-tools";
import ModeIcon, { MODE_TEXT } from "@/components/mode-icon";

function Walk({ minutes }: { minutes: number }) {
  return (
    <div className="flex items-center gap-1 pl-12 text-[11px] text-zinc-400">
      <ModeIcon mode="walk" className="h-3 w-3" />
      {MODE_TEXT.walk} {minutes}분
    </div>
  );
}

/**
 * 이동 구간을 환승 안내처럼 — 승차마다 출발 시각·노선 색·탈 역 → 내릴 역. 읽기 전용(여행기 화면에서도 쓴다).
 * live=false(빌드 때 만든 여행기)는 다시 계산하지 않으므로 임시 구간에 "계산 중"을 붙이지 않는다.
 */
export default function TransitGuide({ rows, live = true }: { rows: GuideRow[]; live?: boolean }) {
  return (
    <div className="min-w-0 flex-1 space-y-0.5">
      {rows.map((row, i) =>
        row.kind === "mode" ? (
          <div key={i} className="flex items-center gap-2 text-xs">
            <ModeIcon mode={row.mode} className="h-4 w-4 shrink-0 text-zinc-500" />
            {row.provisional ? (
              <span className="text-zinc-400">임시 {row.minutes}분{live && " · 계산 중"}</span>
            ) : (
              <span className="font-medium text-zinc-700">{MODE_TEXT[row.mode]} {row.minutes}분</span>
            )}
          </div>
        ) : (
          <div key={i} className="space-y-0.5">
            {row.walkBefore !== undefined && <Walk minutes={row.walkBefore} />}
            <div className="flex items-stretch gap-2 text-xs">
              <span className="w-10 shrink-0 pt-0.5 font-mono text-[11px] text-zinc-500">
                {row.departMinutes !== undefined ? formatDayTime(row.departMinutes) : ""}
              </span>
              <span className="w-1 shrink-0 rounded-full" style={{ backgroundColor: row.color ?? "#a1a1aa" }} aria-hidden />
              <span className="min-w-0 flex-1 leading-snug">
                <span className="font-medium text-zinc-800">{row.line}</span>
                {row.from && row.to && <span className="block truncate text-zinc-500">{row.from} → {row.to}</span>}
              </span>
              <span className="shrink-0 pt-0.5 text-zinc-500">{row.minutes}분</span>
            </div>
            {row.walkAfter !== undefined && <Walk minutes={row.walkAfter} />}
          </div>
        )
      )}
    </div>
  );
}
