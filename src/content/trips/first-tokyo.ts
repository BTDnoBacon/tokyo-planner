import type { CuratedTrip } from "../../lib/trips";

const trip: CuratedTrip = {
  slug: "first-tokyo",
  title: "처음 가는 도쿄, 이틀 클래식",
  summary: "동쪽 옛 동네와 서쪽 번화가를 하루씩. 처음 가면 꼭 보는 곳만 골라 무리 없이 잇는다.",
  kind: "recommended",
  tags: ["첫 도쿄", "2일"],
  startHour: 9,
  days: [
    {
      name: "아사쿠사·우에노·아키하바라",
      intro: "오전엔 절과 전망대, 오후엔 시장과 전자상가. 동쪽을 한 바퀴 돈다.",
      places: [
        { name: "센소지", lat: 35.7148, lng: 139.7967, stayMinutes: 75, note: "가미나리몬부터 나카미세 거리를 걸어 들어간다. 이른 시간이 덜 붐빈다." },
        { name: "도쿄 스카이트리", lat: 35.7101, lng: 139.8107, stayMinutes: 90, note: "맑은 날은 전망대, 흐리면 아래 쇼핑몰만 둘러봐도 된다." },
        { name: "우에노 공원", lat: 35.7146, lng: 139.7732, stayMinutes: 60, note: "연못과 산책로. 박물관을 넣으려면 체류를 늘린다." },
        { name: "아메요코 시장", lat: 35.7105, lng: 139.7747, stayMinutes: 60, mode: "walk", note: "철길 아래 시장 골목. 간식으로 늦은 점심을 대신하기 좋다." },
        { name: "아키하바라 전자상가", lat: 35.6984, lng: 139.7731, stayMinutes: 90, note: "전자제품·게임·피규어 가게가 모인 거리." },
      ],
    },
    {
      name: "하라주쿠·시부야·신주쿠",
      intro: "숲길로 시작해 골목 쇼핑, 해 질 녘 전망, 밤엔 좁은 술집 골목.",
      places: [
        { name: "메이지 신궁", lat: 35.6764, lng: 139.6993, stayMinutes: 75, note: "큰 도리이를 지나 숲길을 걷는다. 아침 공기가 좋다." },
        { name: "다케시타 거리", lat: 35.6717, lng: 139.7027, stayMinutes: 60, mode: "walk", note: "하라주쿠 역 건너편 좁은 쇼핑 거리." },
        { name: "오모테산도", lat: 35.6654, lng: 139.7105, stayMinutes: 150, mode: "walk", note: "가로수길을 따라 건축 구경하며 걷다가 골목 안쪽에서 점심과 카페." },
        { name: "시부야 스크램블 교차로", lat: 35.6595, lng: 139.7005, stayMinutes: 60, note: "건너 보고, 위층 카페에서 내려다보기." },
        { name: "시부야 스카이", lat: 35.6584, lng: 139.7022, stayMinutes: 90, mode: "walk", note: "해 질 무렵 시간대가 인기라 미리 예약한다. 해 지는 시각은 계절마다 다르니 앞 일정의 체류로 맞춘다." },
        { name: "오모이데요코초", lat: 35.6932, lng: 139.6995, stayMinutes: 90, note: "신주쿠 역 옆 꼬치구이 골목. 가게가 작아 자리가 날 때까지 기다리기도 한다." },
      ],
    },
  ],
};

export default trip;
