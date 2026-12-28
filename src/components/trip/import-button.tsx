"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { encodePlanToHash, shareSupported } from "@/lib/share";
import type { DayPlan } from "@/lib/types";

/**
 * 여행기를 편집기로 — 공유 링크와 같은 인코딩으로 편집기(/)에 넘기고,
 * 덮어쓰기 확인·불러오기는 편집기의 SharedPlanLoader가 맡는다.
 */
export default function ImportButton({ days, startHour, name }: { days: DayPlan[]; startHour: number; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleImport() {
    setBusy(true);
    const hash = shareSupported() ? await encodePlanToHash({ days, startHour, name }) : "";
    router.push(`/${hash}`);
  }

  return (
    <button
      onClick={handleImport}
      disabled={busy}
      className="w-full rounded-full bg-zinc-900 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-60 md:w-auto"
    >
      {busy ? "여는 중…" : "내 일정으로 가져오기"}
    </button>
  );
}
