/**
 * UI 확인용 헤드리스 스크린샷.
 *   tsx scripts/screenshot.ts [URL] [출력 디렉터리] [--seed]
 * 기본값: http://localhost:3000 → .screenshots/
 * 뷰포트마다 한 장씩 저장하고, 모바일은 시트를 단계별로 펼쳐가며 찍는다.
 * --seed를 주면 샘플 플랜을 localStorage에 넣고 찍는다.
 */
import { chromium, type Page } from "playwright";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const args = process.argv.slice(2);
const seed = args.includes("--seed");
const positional = args.filter((a) => !a.startsWith("--"));
const url = positional[0] ?? "http://localhost:3000";
const outDir = positional[1] ?? ".screenshots";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
];

/** 빈 화면 대신 실제 사용 상태를 찍기 위한 샘플 플랜 (--seed 옵션) */
const SEED_DRAFT = {
  activeDayIndex: 0,
  startHour: 9,
  days: [
    {
      places: [
        { id: "s1", name: "신주쿠 교엔", lat: 35.6852, lng: 139.71, order: 1, stayMinutes: 90, memo: "입장권 미리 구매" },
        { id: "s2", name: "시부야 스카이", lat: 35.6580, lng: 139.7016, order: 2, stayMinutes: 60, appointmentMinutes: 690 },
        { id: "s3", name: "메이지 진구", lat: 35.6764, lng: 139.6993, order: 3, stayMinutes: 60 },
      ],
      transits: [{ fromId: "s1", toId: "s2", mode: "transit", minutes: 21 }],
      name: "신주쿠·시부야",
    },
    { places: [{ id: "t1", name: "도쿄 타워", lat: 35.6586, lng: 139.7454, order: 1, stayMinutes: 60 }], transits: [], name: "미나토" },
  ],
};

/** 지도 타일 로딩이 끝나길 기다린다 (네트워크가 계속 흐르는 페이지라 idle은 못 씀) */
async function settle(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(2500);
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch(); // headless 기본값
  const shots: string[] = [];

  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 2,
      locale: "ko-KR",
      isMobile: viewport.name === "mobile",
      hasTouch: viewport.name !== "desktop",
    });
    if (seed) {
      await context.addInitScript((draft) => {
        localStorage.setItem("tokyo-planner-draft", JSON.stringify(draft));
      }, SEED_DRAFT);
    }
    const page = await context.newPage();
    await page.goto(url);
    await settle(page);

    const shot = async (label: string) => {
      const file = join(outDir, `${viewport.name}-${label}.png`);
      await page.screenshot({ path: file });
      shots.push(file);
    };

    await shot("01-initial");

    // 모바일만: 시트를 peek → half → full로 올리며 각 단계를 기록
    if (viewport.name === "mobile") {
      const handle = page.locator('aside button[aria-label$="펼치기"], aside button[aria-label$="접기"]').first();
      await handle.click();
      await page.waitForTimeout(500);
      await shot("02-half");
      await handle.click();
      await page.waitForTimeout(500);
      await shot("03-full");

    }

    // 일정 화면 상태별: 이동 행 펼침 → 장소 카드 펼침 → 여행 중 모드
    const sheet = page.locator("aside");
    await sheet.locator('li > button[aria-expanded]').first().click();
    await page.waitForTimeout(800);
    await shot("04-transit-open");
    await sheet.locator('[role="button"][aria-expanded]').first().click();
    await page.waitForTimeout(800);
    await shot("05-place-open");
    await page.getByRole("switch", { name: "여행 중" }).click();
    await page.waitForTimeout(500);
    await shot("06-travel-mode");
    await page.getByRole("switch", { name: "여행 중" }).click();
    await page.getByRole("button", { name: "전체" }).click();
    await page.waitForTimeout(500);
    await shot("07-overview");

    // 추천 여행기: 둘러보기 → 여행기
    await page.goto(new URL("/trips", url).href);
    await settle(page);
    await shot("08-trips");
    await page.locator('a[href^="/trips/"]').first().click();
    await page.waitForURL("**/trips/*");
    await settle(page);
    await shot("09-trip");

    await context.close();
  }

  await browser.close();
  console.log(shots.join("\n"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
