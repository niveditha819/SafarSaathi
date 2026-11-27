const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty"];

function numberToWords(n: number): string {
  if (n < 20) return ONES[n] ?? String(n);
  const tens = Math.floor(n / 10);
  const rem = n % 10;
  return rem === 0 ? TENS[tens] : `${TENS[tens]} ${ONES[rem]}`;
}

export function timeToSpokenWords(hourStr: string, minStr: string, ampm?: string): string {
  const rawHour = Number(hourStr);
  const minute = Number(minStr);
  const hour12 = rawHour === 0 ? 12 : rawHour > 12 ? rawHour - 12 : rawHour;
  const hourWords = numberToWords(hour12);

  let minWords = "";
  if (minute === 0) {
    minWords = ampm ? "" : "o'clock";
  } else if (minute < 10) {
    minWords = `oh ${ONES[minute]}`;
  } else {
    minWords = numberToWords(minute);
  }

  const suffix = ampm ? ` ${ampm.toUpperCase()[0]} ${ampm.toUpperCase()[1]}` : "";
  return `${hourWords}${minWords ? ` ${minWords}` : ""}${suffix}`.trim();
}

export function resolveAudioUrl(audioUrl: string): string {
  if (/^https?:\/\//i.test(audioUrl)) return audioUrl;
  if (audioUrl.startsWith("/api/") && /^https?:\/\//i.test(API_BASE)) {
    const origin = API_BASE.replace(/\/api$/, "");
    return `${origin}${audioUrl}`;
  }
  return audioUrl;
}

export function formatForSpeech(text: string): string {
  let spoken = text.replace(/\b(\d{1,2}):(\d{2})(?:\s*(AM|PM))?\b/gi, (_, h: string, m: string, ap?: string) =>
    timeToSpokenWords(h, m, ap),
  );
  spoken = spoken.replace(/₹\s*([\d,]+)/g, (_, amt: string) => `${amt.replace(/,/g, "")} rupees`);
  spoken = spoken.replace(/\b(\d+)\s*min\b/gi, "$1 minutes");
  spoken = spoken.replace(/[—·]/g, ", ");
  return spoken;
}

function pickPreferredVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const priorities = [
    (v: SpeechSynthesisVoice) => /neerja|heera|aditi|veena|monika|raveena/i.test(v.name),
    (v: SpeechSynthesisVoice) =>
      v.lang.toLowerCase() === "en-in" && /natural|google|microsoft/i.test(v.name),
    (v: SpeechSynthesisVoice) => v.lang.toLowerCase().startsWith("en-in"),
    (v: SpeechSynthesisVoice) => /natural|google/i.test(v.name) && v.lang.toLowerCase().startsWith("en"),
    (v: SpeechSynthesisVoice) => v.lang.toLowerCase().startsWith("en"),
  ];
  for (const matcher of priorities) {
    const found = voices.find(matcher);
    if (found) return found;
  }
  return voices[0] ?? null;
}

export function speakBrowserFallback(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(formatForSpeech(text));
  const voices = window.speechSynthesis.getVoices?.() ?? [];
  const chosen = pickPreferredVoice(voices);
  if (chosen) {
    utterance.voice = chosen;
  }
  utterance.lang = chosen?.lang || "en-IN";
  utterance.rate = 0.96;
  utterance.pitch = 1.02;
  window.speechSynthesis.speak(utterance);
}

export async function playVoiceAlert(text: string, audioUrl: string | null): Promise<boolean> {
  if (audioUrl) {
    try {
      const audio = new Audio(resolveAudioUrl(audioUrl));
      await audio.play();
      return true;
    } catch {
      return false;
    }
  }
  speakBrowserFallback(text);
  return true;
}
