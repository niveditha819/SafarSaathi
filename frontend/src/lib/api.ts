import type {
  ActiveAlert,
  HealthResponse,
  HistoryItem,
  LateMessage,
  RideAppQuote,
  RideLinks,
  Rules,
  TravelOption,
  Trip,
  TripEvent,
  VoiceLanguage,
} from "./types";

const BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);

  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const resp = await fetch(`${BASE}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
    if (!resp.ok) {
      let code = `HTTP_${resp.status}`;
      let message = `Request failed (${resp.status})`;
      try {
        const body = (await resp.json()) as { error?: { code?: string; message?: string } };
        if (body?.error?.code) code = body.error.code;
        if (body?.error?.message) message = body.error.message;
      } catch {
        // ignore JSON parse failure on error body
      }
      throw new ApiError(code, message, resp.status);
    }
    if (resp.status === 204) {
      return undefined as T;
    }
    return (await resp.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError("NETWORK", "Can't reach SafarSaathi. Check your connection.", 0);
  } finally {
    window.clearTimeout(timeout);
  }
}

export const api = {
  getHealth: () => request<HealthResponse>("/health"),

  getNextTrip: (refresh = false) =>
    request<Trip>(refresh ? "/trips/next?refresh=true" : "/trips/next"),

  getTodayEvents: () => request<TripEvent[]>("/events/today"),

  askTrip: (text: string) =>
    request<Trip>("/trips/ask", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  markLeft: (tripId: string) =>
    request<Trip>(`/trips/${encodeURIComponent(tripId)}/left`, { method: "POST" }),

  markArrived: (tripId: string) =>
    request<Trip>(`/trips/${encodeURIComponent(tripId)}/arrived`, { method: "POST" }),

  simulateLate: (tripId: string) =>
    request<LateMessage>(`/trips/${encodeURIComponent(tripId)}/simulate-late`, {
      method: "POST",
    }),

  getRules: () => request<Rules>("/rules"),

  putRules: (rules: Rules) =>
    request<Rules>("/rules", {
      method: "PUT",
      body: JSON.stringify(rules),
    }),

  getPendingMessage: () => request<LateMessage | null>("/messages/pending"),

  patchMessage: (msgId: string, body: string) =>
    request<LateMessage>(`/messages/${encodeURIComponent(msgId)}`, {
      method: "PATCH",
      body: JSON.stringify({ body }),
    }),

  approveMessage: (msgId: string) =>
    request<LateMessage>(`/messages/${encodeURIComponent(msgId)}/approve`, {
      method: "POST",
    }),

  cancelMessage: (msgId: string) =>
    request<LateMessage>(`/messages/${encodeURIComponent(msgId)}/cancel`, {
      method: "POST",
    }),

  getHistory: () => request<HistoryItem[]>("/history"),

  uploadScreenshot: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<TravelOption[]>("/rides/screenshot", {
      method: "POST",
      body: form,
    });
  },

  getRideLinks: () => request<RideLinks>("/rides/links"),

  getAppQuotes: () => request<RideAppQuote[]>("/rides/quotes"),

  getVoiceAlert: (tripId: string, lang?: VoiceLanguage) =>
    request<{ audioUrl: string | null; text: string; lang?: VoiceLanguage }>(
      `/voice/alert/${encodeURIComponent(tripId)}${lang ? `?lang=${encodeURIComponent(lang)}` : ""}`,
    ),

  speakSample: (text: string, lang: VoiceLanguage) =>
    request<{ audioUrl: string | null; text: string; lang: VoiceLanguage }>("/voice/speak", {
      method: "POST",
      body: JSON.stringify({ text, lang }),
    }),

  getActiveAlert: () => request<ActiveAlert | null>("/alerts/active"),

  snoozeAlert: (tripId: string, minutes = 5) =>
    request<Trip>(`/alerts/${encodeURIComponent(tripId)}/snooze`, {
      method: "POST",
      body: JSON.stringify({ minutes }),
    }),

  subscribePush: (subscription: PushSubscriptionJSON) =>
    request<{ ok: boolean }>("/push/subscribe", {
      method: "POST",
      body: JSON.stringify(subscription),
    }),

  demoFastForward: (to: string) =>
    request<{ now: string }>("/demo/fast-forward", {
      method: "POST",
      body: JSON.stringify({ to }),
    }),

  demoReset: () => request<{ ok: boolean }>("/demo/reset", { method: "POST" }),
};
