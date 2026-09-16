"use client";

import { useEffect } from "react";
import RoutePanel from "@/components/route-panel";

/** 저장된 루트 관리 — 상시 노출 대신 필요할 때만 여는 오버레이 (모바일 시트 / 데스크톱 모달) */
export default function RouteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-end md:items-center md:justify-center">
      <button
        onClick={onClose}
        aria-label="닫기"
        className="absolute inset-0 bg-zinc-900/30 backdrop-blur-[1px]"
      />
      <div className="relative flex max-h-[80dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] shadow-xl md:max-w-sm md:rounded-2xl md:pb-0">
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-800">루트 관리</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
            aria-label="닫기"
          >
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <RoutePanel onLoad={onClose} />
        </div>
      </div>
    </div>
  );
}
