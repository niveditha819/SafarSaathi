const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export function resolveAudioUrl(audioUrl: string): string {
  if (/^https?:\/\//i.test(audioUrl)) return audioUrl;
  if (audioUrl.startsWith("/api/") && /^https?:\/\//i.test(API_BASE)) {
    const origin = API_BASE.replace(/\/api$/, "");
    return `${origin}${audioUrl}`;
  }
  return audioUrl;
}

export function formatForSpeech(text: string): string {
  return text.replace(/₹\s*(\d[\d,]*)/g, "$1 rupees").replace(/\b(\d+)\s*min\b/gi, "$1 minutes");
}

function pickPreferredVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const priorities = [
    (v: SpeechSynthesisVoice) => /neerja|heera|aditi|veena|monika|raveena/i.test(v.name),
    (v: SpeechSynthesisVoice) => v.lang.toLowerCase() === "en-in" && /natural|google|microsoft/i.test(v.name),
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
  utterance.rate = 0.98;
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
