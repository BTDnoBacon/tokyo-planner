import type { CuratedTrip } from "../../lib/trips";

const trip: CuratedTrip = {
  slug: "ginza-bayside",
  title: "시장 아침부터 바닷가 노을까지",
  summary: "쓰키지에서 아침을 먹고 긴자·도쿄역을 지나 도요스·오다이바 바닷가에서 하루를 마친다.",
  kind: "recommended",
  tags: ["하루", "먹거리", "야경"],
  startHour: 8,
  days: [
    {
      name: "쓰키지·긴자·오다이바",
      intro: "오전은 걸어서, 오후는 바다 쪽으로 전철을 탄다.",
      places: [
        { name: "쓰키지 장외시장", lat: 35.6654, lng: 139.7707, stayMinutes: 60, note: "해산물 덮밥이나 계란말이로 아침. 오전에 가야 문 연 가게가 많다." },
        { name: "긴자", lat: 35.6717, lng: 139.7649, stayMinutes: 120, mode: "walk", note: "주말엔 큰길이 보행자 천국이 되기도 한다. 백화점 지하 식품관 구경." },
        { name: "도쿄역 마루노우치 역사", lat: 35.6812, lng: 139.7671, stayMinutes: 45, note: "붉은 벽돌 역사 앞 광장에서 사진. 역 안 기념품 거리도 볼만하다." },
        { name: "팀랩 플래닛 도요스", lat: 35.6492, lng: 139.7898, stayMinutes: 120, note: "물에 발을 담그는 전시라 걷어 올리기 쉬운 바지가 편하다. 날짜·시간 지정 예약." },
        { name: "오다이바 해변공원", lat: 35.6297, lng: 139.7754, stayMinutes: 90, note: "레인보우 브리지 쪽으로 해 지는 걸 본다. 겨울엔 이 시각이면 노을, 여름엔 해가 길어 앞 일정을 늘려도 된다." },
      ],
    },
  ],
};

export default trip;
