"use client";

import { useState, type ReactNode } from "react";

/**
 * 지도 위 날씨·환율 위젯.
 * 데스크톱은 카드를 항상 펼쳐두고, 모바일은 지도 공간을 지키기 위해 요약 pill로 접는다.
 */
export default function MapWidgets({
  summary,
  children,
}: {
  summary: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="absolute top-3 right-3 z-10 flex w-44 flex-col items-end gap-2 drop-shadow-md lg:w-52">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-md md:hidden"
      >
        {summary}
        <span className={`text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`}>⌄</span>
      </button>
      <div className={`w-full flex-col gap-2 ${open ? "flex" : "hidden"} md:flex`}>{children}</div>
    </div>
  );
}
