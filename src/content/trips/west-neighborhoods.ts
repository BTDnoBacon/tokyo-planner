import type { CuratedTrip } from "../../lib/trips";

const trip: CuratedTrip = {
  slug: "west-neighborhoods",
  title: "관광지 말고 동네, 서쪽 산책",
  summary: "공원 호수, 빈티지 골목, 강변 카페. 큰 볼거리 없이 걷고 쉬는 하루.",
  kind: "recommended",
  tags: ["하루", "산책", "두 번째 도쿄"],
  startHour: 10,
  days: [
    {
      name: "기치조지·시모키타자와·나카메구로",
      intro: "서쪽 끝에서 시작해 도심 쪽으로 돌아온다.",
      places: [
        { name: "이노카시라 공원", lat: 35.6997, lng: 139.5731, stayMinutes: 90, note: "호수를 한 바퀴. 기치조지 역에서 상점가를 지나 걸어간다." },
        { name: "시모키타자와", lat: 35.6613, lng: 139.6681, stayMinutes: 120, note: "헌 옷 가게와 작은 카페가 많은 골목 동네. 점심도 여기서." },
        { name: "나카메구로 메구로강", lat: 35.644, lng: 139.6985, stayMinutes: 60, note: "강변을 따라 걷는 길. 봄엔 벚꽃 명소라 많이 붐빈다." },
        { name: "에비스 가든 플레이스", lat: 35.642, lng: 139.7135, stayMinutes: 60, note: "광장과 건물 사이 산책, 저녁 먹기 전 쉬어 가기." },
      ],
    },
  ],
};

export default trip;
