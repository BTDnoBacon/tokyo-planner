export interface Place {
  id: string;
  name: string;
  lat: number;
  lng: number;
  stayMinutes: number;
  order: number;
  memo?: string;
  /** 일차 시작일의 자정 기준 분. 다음 날 예약은 1440 이상. */
  appointmentMinutes?: number;
  bufferMinutes?: number;
  completed?: boolean;
  lodgingRole?: "start" | "end";
}

export type TransportMode = "walk" | "transit" | "taxi";

export interface Transit {
  fromId: string;
  toId: string;
  mode: TransportMode;
  minutes: number;
  /** 엔진이 계산한 경로 단계 — 일정과 함께 저장한다 (공유 링크에는 넣지 않음) */
  steps?: TransitStep[];
  /** steps를 계산한 출발 조건(segmentSignature). 지금 조건과 같을 때만 단계 시각을 보인다 */
  stepsSignature?: string;
}

export interface TransitStep {
  type: "walk" | "train";
  lineName: string;
  fromStation?: string;
  toStation?: string;
  minutes: number;
  color?: string;
  /** 엔진 서비스일 기준 초 (심야는 24시 이상). 화면은 engineSecsToMinutes로만 표기한다 */
  departSecs?: number;
  arriveSecs?: number;
}

export interface DayPlan {
  /** 일차 이름 (예: 아사쿠사·우에노). 없으면 Day N만 보인다 */
  name?: string;
  places: Place[];
  transits: Transit[];
}

export interface Route {
  id: string;
  name: string;
  date: string;    // "YYYY-MM-DD"
  days: DayPlan[];
  createdAt: number;
}
