export type Mode = "METRO" | "BUS" | "CAB" | "AUTO" | "BIKE_TAXI";

export type TripState =
  | "PLANNED"
  | "ALERT_SCHEDULED"
  | "ALERTED"
  | "EN_ROUTE"
  | "RUNNING_LATE"
  | "AWAITING_APPROVAL"
  | "ARRIVED"
  | "CANCELLED";

export type MessageStatus =
  | "DRAFTED"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "SENT"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED";

export type PriceSource = "ocr" | "table" | "gtfs" | "fixture";

export type ReasonCode =
  | "FASTEST"
  | "CHEAPEST"
  | "RAIN_SAFE"
  | "SURGE_AVOIDED"
  | "MOST_RELIABLE"
  | "OVER_BUDGET"
  | "PREFERRED_MODE";

export interface TravelOption {
  mode: Mode;
  etaMin: number;
  walkMin: number;
  waitMin: number;
  costInr: number;
  reliability: number;
  score: number | null;
  surge: boolean;
  priceSource: PriceSource;
  excludedReason?: string | null;
}

export interface TripEvent {
  id: string;
  title: string;
  start: string;
  location: string;
  organizerEmail?: string | null;
}

export interface WeatherInfo {
  rainProb: number;
  precipMmH: number;
}

export interface Trip {
  tripId: string;
  state: TripState;
  event: TripEvent;
  best: TravelOption;
  leaveAt: string;
  explanation: string;
  reasonCodes: ReasonCode[];
  options: TravelOption[];
  weather: WeatherInfo;
  missing: string[];
  updatedAt: string;
}

export type VoiceLanguage = "en-IN" | "hi-IN" | "kn-IN";

export interface Rules {
  maxBudgetInr: number;
  preferredModes: Mode[];
  avoidModes: Mode[];
  bufferMin: number;
  maxWalkMin: number;
  rainAvoidTwoWheeler: boolean;
  voiceEnabled: boolean;
  voiceLanguage?: VoiceLanguage;
  homeLabel: string;
}

export interface LateMessage {
  msgId: string;
  tripId: string;
  to: string;
  subject: string;
  body: string;
  status: MessageStatus;
  minutesLate: number;
}

export interface HistoryItem {
  ts: string;
  action: string;
  detail: string;
}

export interface HealthResponse {
  status: string;
  demoMode: boolean;
  providers: Record<string, string>;
}

export interface ActiveAlert {
  type: "LEAVE_NOW" | "LATE";
  tripId: string;
  firedAt: string;
}

export interface RideDeepLink {
  label: string;
  url: string;
}

export interface RideLinks {
  uber: RideDeepLink;
  ola: RideDeepLink;
  rapido: RideDeepLink;
}

export interface RideAppQuote {
  app: string;
  product: string;
  mode: Mode;
  priceInr: number;
  pickupMin: number;
  tripMin: number;
  surge: boolean;
  surgeMultiplier: number;
  priceSource: PriceSource;
  url: string;
}
