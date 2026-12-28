"use client";

import { useEffect } from "react";
import { HASH_PREFIX } from "@/lib/share";

/** 편집기가 /plan으로 옮기기 전의 공유 링크(/#plan=…)를 편집기로 넘긴다 */
export default function LegacyHashRedirect() {
  useEffect(() => {
    if (location.hash.startsWith(HASH_PREFIX)) location.replace(`/plan${location.hash}`);
  }, []);
  return null;
}
