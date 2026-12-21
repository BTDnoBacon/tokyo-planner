import type { RouteMeta } from "./types";

/** 화면에 보일 노선 이름 하나 — 한국어 → 영어 → 원문 → 약칭 순. 언어를 이어 붙이지 않는다. */
export function routeDisplayName(meta: Pick<RouteMeta, "nameKo" | "nameEn" | "longName" | "shortName">): string {
  return meta.nameKo || meta.nameEn || meta.longName || meta.shortName;
}
