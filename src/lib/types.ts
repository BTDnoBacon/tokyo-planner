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
}

export interface TransitStep {
  type: "walk" | "train";
  lineName: string;
  fromStation?: string;
  toStation?: string;
  minutes: number;
  color?: string;
}

export interface DayPlan {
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
