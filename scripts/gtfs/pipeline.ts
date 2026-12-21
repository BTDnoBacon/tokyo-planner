/**
 * TokyoGTFS → RAPTOR용 바이너리 시간표 빌드 파이프라인.
 *
 * 직접 실행: pnpm data:build (= tsx scripts/gtfs/build.ts)
 * 입력: data/gtfs/extracted/, 출력: data/engine/tokyo-rail.bin
 * 데이터 다운로드까지 포함한 자동 준비는 prepare.ts 참고 (배포 빌드에서 사용).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { parseCsvRecords } from "./csv";
import { buildTimetable, type GtfsInput, type GtfsStop, type GtfsTrip } from "./transform";
import { serializeTimetable, deserializeTimetable } from "../../src/lib/engine/format";
import { parseGtfsTime, activeServices } from "../../src/lib/engine/calendar";
import type { RouteMeta, ServiceCalendar } from "../../src/lib/engine/types";

const GTFS_DIR = join(process.cwd(), "data/gtfs/extracted");
const OUT_DIR = join(process.cwd(), "data/engine");
const OUT_FILE = join(OUT_DIR, "tokyo-rail.bin");

function read(name: string): string {
  return readFileSync(join(GTFS_DIR, name), "utf8");
}

function step(label: string): (detail?: string) => void {
  const start = performance.now();
  return (detail = "") => {
    const ms = Math.round(performance.now() - start);
    console.log(`  ${label}: ${ms}ms ${detail}`);
  };
}

export function runPipeline() {
  const total = performance.now();
  console.log("GTFS → Timetable 빌드 시작");

  // ── translations (역명·노선명 ko/en) ──
  let done = step("translations.txt");
  const nameKo = new Map<string, string>();
  const nameEn = new Map<string, string>();
  const routeNameKo = new Map<string, string>();
  const routeNameEn = new Map<string, string>();
  for (const rec of parseCsvRecords(read("translations.txt"))) {
    const table = rec.get("table_name");
    const field = rec.get("field_name");
    const lang = rec.get("language");
    let ko: Map<string, string>, en: Map<string, string>;
    if (table === "stops" && field === "stop_name") [ko, en] = [nameKo, nameEn];
    else if (table === "routes" && field === "route_long_name") [ko, en] = [routeNameKo, routeNameEn];
    else continue;
    if (lang === "ko") ko.set(rec.get("record_id"), rec.get("translation"));
    else if (lang === "en") en.set(rec.get("record_id"), rec.get("translation"));
  }
  done(`역 ko ${nameKo.size} / en ${nameEn.size}, 노선 ko ${routeNameKo.size} / en ${routeNameEn.size}`);

  // ── stops ──
  done = step("stops.txt");
  const stops: GtfsStop[] = [];
  for (const rec of parseCsvRecords(read("stops.txt"))) {
    const id = rec.get("stop_id");
    stops.push({
      id,
      name: rec.get("stop_name"),
      nameKo: nameKo.get(id) ?? "",
      nameEn: nameEn.get(id) ?? "",
      lat: Number(rec.get("stop_lat")),
      lon: Number(rec.get("stop_lon")),
      isStation: rec.get("location_type") === "1",
      parentId: rec.get("parent_station"),
    });
  }
  const stopIdx = new Map(stops.map((s, i) => [s.id, i]));
  done(`${stops.length} stops`);

  // ── routes ──
  done = step("routes.txt");
  const routes: RouteMeta[] = [];
  for (const rec of parseCsvRecords(read("routes.txt"))) {
    const id = rec.get("route_id");
    routes.push({
      id,
      agencyId: rec.get("agency_id"),
      shortName: rec.get("route_short_name"),
      longName: rec.get("route_long_name"),
      nameKo: routeNameKo.get(id) ?? "",
      nameEn: routeNameEn.get(id) ?? "",
      type: Number(rec.get("route_type")),
      color: rec.get("route_color"),
      textColor: rec.get("route_text_color"),
    });
  }
  done(`${routes.length} routes`);

  // ── calendar / calendar_dates ──
  done = step("calendar");
  const services: ServiceCalendar[] = [];
  const svcByIdx = new Map<string, ServiceCalendar>();
  for (const rec of parseCsvRecords(read("calendar.txt"))) {
    const svc: ServiceCalendar = {
      id: rec.get("service_id"),
      weekdays:
        (Number(rec.get("monday")) << 0) |
        (Number(rec.get("tuesday")) << 1) |
        (Number(rec.get("wednesday")) << 2) |
        (Number(rec.get("thursday")) << 3) |
        (Number(rec.get("friday")) << 4) |
        (Number(rec.get("saturday")) << 5) |
        (Number(rec.get("sunday")) << 6),
      startDate: Number(rec.get("start_date")),
      endDate: Number(rec.get("end_date")),
      addedDates: [],
      removedDates: [],
    };
    services.push(svc);
    svcByIdx.set(svc.id, svc);
  }
  for (const rec of parseCsvRecords(read("calendar_dates.txt"))) {
    let svc = svcByIdx.get(rec.get("service_id"));
    if (!svc) {
      // calendar.txt에 없는 service — exception만으로 정의되는 경우
      svc = {
        id: rec.get("service_id"),
        weekdays: 0,
        startDate: 0,
        endDate: 0,
        addedDates: [],
        removedDates: [],
      };
      services.push(svc);
      svcByIdx.set(svc.id, svc);
    }
    const date = Number(rec.get("date"));
    if (rec.get("exception_type") === "1") svc.addedDates.push(date);
    else svc.removedDates.push(date);
  }
  done(`${services.length} services`);

  // ── trips ──
  done = step("trips.txt");
  const trips: GtfsTrip[] = [];
  const tripByIdx = new Map<string, GtfsTrip>();
  for (const rec of parseCsvRecords(read("trips.txt"))) {
    const trip: GtfsTrip = {
      id: rec.get("trip_id"),
      routeId: rec.get("route_id"),
      serviceId: rec.get("service_id"),
      headsign: rec.get("trip_headsign"),
      stopTimes: [],
      shapeId: rec.get("shape_id") || undefined,
      stopDists: [],
    };
    trips.push(trip);
    tripByIdx.set(trip.id, trip);
  }
  done(`${trips.length} trips`);

  // ── shapes (노선 선형 — 표시 전용) ──
  done = step("shapes.txt");
  const shapeRows = new Map<string, { seq: number; lat: number; lon: number; dist: number }[]>();
  for (const rec of parseCsvRecords(read("shapes.txt"))) {
    const id = rec.get("shape_id");
    let rows = shapeRows.get(id);
    if (!rows) {
      rows = [];
      shapeRows.set(id, rows);
    }
    rows.push({
      seq: Number(rec.get("shape_pt_sequence")),
      lat: Number(rec.get("shape_pt_lat")),
      lon: Number(rec.get("shape_pt_lon")),
      dist: Number(rec.get("shape_dist_traveled")),
    });
  }
  const shapes = new Map<string, number[]>();
  let shapePts = 0;
  for (const [id, rows] of shapeRows) {
    rows.sort((a, b) => a.seq - b.seq);
    const flat: number[] = new Array(rows.length * 3);
    rows.forEach((row, i) => {
      flat[i * 3] = row.lat;
      flat[i * 3 + 1] = row.lon;
      flat[i * 3 + 2] = row.dist;
    });
    shapes.set(id, flat);
    shapePts += rows.length;
  }
  done(`${shapes.size} shapes / ${shapePts} points`);

  // ── stop_times (최대 파일 — 121만 행) ──
  done = step("stop_times.txt");
  let stRows = 0;
  let badRefs = 0;
  let nonMonotonic = 0;
  // 빈 시각(비-timepoint 행)은 GTFS상 합법이지만 우리 모델은 전 정차역 시각을 요구 —
  // NaN이 Int32Array에서 0(자정)으로 둔갑해 탐색을 오염시키므로 해당 trip을 통째로 제외
  const invalidTrips = new Set<string>();
  for (const rec of parseCsvRecords(read("stop_times.txt"))) {
    const tripId = rec.get("trip_id");
    const trip = tripByIdx.get(tripId);
    const stop = stopIdx.get(rec.get("stop_id"));
    if (!trip || stop === undefined) {
      badRefs++;
      continue;
    }
    const arr = parseGtfsTime(rec.get("arrival_time"));
    const dep = parseGtfsTime(rec.get("departure_time"));
    if (!Number.isFinite(arr) || !Number.isFinite(dep)) {
      invalidTrips.add(tripId);
      continue;
    }
    if (dep < arr) nonMonotonic++;
    trip.stopTimes.push(Number(rec.get("stop_sequence")), stop, arr, dep);
    // 선형 앵커용 — stopTimes push와 항상 같은 순서 유지
    trip.stopDists!.push(Number(rec.get("shape_dist_traveled")));
    stRows++;
  }
  done(`${stRows} rows (참조 오류 ${badRefs}, dep<arr ${nonMonotonic}, 시각 누락 trip ${invalidTrips.size})`);
  if (badRefs > 0) throw new Error(`stop_times에 미해결 참조 ${badRefs}건 — 데이터 확인 필요`);
  if (invalidTrips.size > trips.length * 0.05) {
    throw new Error(`시각 누락 trip이 ${invalidTrips.size}건 (5% 초과) — 피드 형식 변화 의심, 파이프라인 보강 필요`);
  }
  const validTrips = invalidTrips.size > 0 ? trips.filter((t) => !invalidTrips.has(t.id)) : trips;

  // ── transfers (직통운전 쌍) ──
  done = step("transfers.txt");
  const continuations: [string, string][] = [];
  for (const rec of parseCsvRecords(read("transfers.txt"))) {
    if (rec.get("transfer_type") === "4") {
      continuations.push([rec.get("from_trip_id"), rec.get("to_trip_id")]);
    }
  }
  done(`${continuations.length} in-seat transfer pairs`);

  // ── 변환 ──
  done = step("transform");
  const input: GtfsInput = { stops, routes, trips: validTrips, continuations, services, shapes };
  const timetable = buildTimetable(input);
  const nRaptorRoutes = timetable.routeStopsIndex.length - 1;
  const nTransfers = timetable.transfersTo.length;
  const nContinuations = timetable.tripContinuation.filter((v) => v >= 0).length;
  let shapedRoutes = 0;
  for (let r = 0; r < nRaptorRoutes; r++) {
    if (timetable.routeShapeIndex[r + 1] > timetable.routeShapeIndex[r]) shapedRoutes++;
  }
  done(
    `raptor routes ${nRaptorRoutes} (선형 ${shapedRoutes}) / trips ${timetable.tripIds.length} / footpaths ${nTransfers} / 직통 ${nContinuations} / 선형점 ${timetable.shapeLats.length}`
  );

  // ── 직렬화 + 라운드트립 검증 ──
  done = step("serialize");
  const bin = serializeTimetable(timetable);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(OUT_FILE, bin);
  // 브라우저(오프라인 PWA)용 gzip 사본 — Web Worker가 fetch 후 DecompressionStream으로 해제
  const publicDir = join(process.cwd(), "public", "engine");
  mkdirSync(publicDir, { recursive: true });
  const gz = gzipSync(bin, { level: 9 });
  writeFileSync(join(publicDir, "tokyo-rail.bin.gz"), gz);
  done(
    `${(bin.length / 1024 / 1024).toFixed(1)}MB → ${OUT_FILE} (+ gzip ${(gz.length / 1024 / 1024).toFixed(1)}MB → public/engine/)`
  );

  done = step("deserialize (검증)");
  const loaded = deserializeTimetable(readFileSync(OUT_FILE));
  if (
    loaded.stopIds.length !== timetable.stopIds.length ||
    loaded.stopTimes.length !== timetable.stopTimes.length ||
    loaded.stopTimes[100] !== timetable.stopTimes[100]
  ) {
    throw new Error("라운드트립 검증 실패");
  }
  done("roundtrip OK");

  // ── 새니티 체크: 신주쿠 검색 + 오늘 운행 서비스 ──
  console.log("\n새니티 체크:");
  const shinjuku = loaded.stopIds
    .map((_, i) => i)
    .filter((i) => loaded.stopNamesKo[i].includes("신주쿠") && !loaded.stopIsStation[i]);
  console.log(`  '신주쿠' 포함 정류장(플랫폼): ${shinjuku.length}개`);
  const sample = shinjuku[0];
  if (sample !== undefined) {
    const nRoutes2 =
      loaded.stopRoutesIndex[sample + 1] - loaded.stopRoutesIndex[sample];
    const nFoot = loaded.transfersIndex[sample + 1] - loaded.transfersIndex[sample];
    console.log(
      `  예: ${loaded.stopNamesKo[sample]} (${loaded.stopIds[sample]}) — raptor route ${nRoutes2}개, 도보환승 ${nFoot}개`
    );
  }
  const today = 20260901; // 화요일 (평일 검증용 고정 날짜)
  const active = activeServices(loaded.services, today);
  console.log(
    `  ${today} 운행 서비스: ${[...active].map((i) => loaded.services[i].id).join(", ")}`
  );

  console.log(`\n완료: ${Math.round(performance.now() - total)}ms`);
}
