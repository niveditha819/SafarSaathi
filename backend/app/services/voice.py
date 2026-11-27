import hashlib
import logging
import os
import re
from pathlib import Path
from typing import Protocol
from zoneinfo import ZoneInfo

import boto3
import edge_tts
import httpx

from app.models import TripSchema, VoiceLanguage
from app.settings import Settings, get_settings
from engine.types import Mode

logger = logging.getLogger(__name__)
_logged_mock_voice = False
IST = ZoneInfo("Asia/Kolkata")

CACHE_DIR = Path(__file__).resolve().parents[2] / ".cache" / "audio"
DEFAULT_MONIKA_VOICE_ID = "1qEiC6qsybMkmnNdVMbK"
VOICE_ALIASES: dict[str, str] = {
    "monika": DEFAULT_MONIKA_VOICE_ID,
    "monica": DEFAULT_MONIKA_VOICE_ID,
    "minica": DEFAULT_MONIKA_VOICE_ID,
    "monika sogam": DEFAULT_MONIKA_VOICE_ID,
}

NEURAL_VOICES: dict[str, str] = {
    "en-IN": "en-IN-NeerjaExpressiveNeural",
    "hi-IN": "hi-IN-SwaraNeural",
    "kn-IN": "kn-IN-SapnaNeural",
}

_TIME_RE = re.compile(r"\b(\d{1,2}):(\d{2})(?:\s*(AM|PM)(?![A-Za-z]))?", re.IGNORECASE)
_ONES = [
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen",
]
_TENS = ["", "", "twenty", "thirty", "forty", "fifty"]

_HI_NUMS = [
    "शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ",
    "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस",
    "बीस", "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अट्ठाईस", "उनतीस",
    "तीस", "इकतीस", "बत्तीस", "तैंतीस", "चौंतीस", "पैंतीस", "छत्तीस", "सैंतीस", "अड़तीस", "उनतालीस",
    "चालीस", "इकतालीस", "बयालीस", "तैंतालीस", "चवालीस", "पैंतालीस", "छियालीस", "सैंतालीस",
    "अड़तालीस", "उनचास",
    "पचास", "इक्यावन", "बावन", "तिरेपन", "चौवन", "पचपन", "छप्पन", "सत्तावन", "अट्ठावन", "उनसठ",
]

_KN_ONES = [
    "ಸೊನ್ನೆ", "ಒಂದು", "ಎರಡು", "ಮೂರು", "ನಾಲ್ಕು", "ಐದು", "ಆರು", "ಏಳು", "ಎಂಟು", "ಒಂಬತ್ತು",
    "ಹತ್ತು", "ಹನ್ನೊಂದು", "ಹನ್ನೆರಡು", "ಹದಿಮೂರು", "ಹದಿನಾಲ್ಕು", "ಹದಿನೈದು",
    "ಹದಿನಾರು", "ಹದಿನೇಳು", "ಹದಿನೆಂಟು", "ಹತ್ತೊಂಬತ್ತು",
]
_KN_TENS_JOIN = ["", "", "ಇಪ್ಪತ್ತ", "ಮೂವತ್ತ", "ನಲವತ್ತ", "ಐವತ್ತ"]
_KN_TENS_EXACT = ["", "", "ಇಪ್ಪತ್ತು", "ಮೂವತ್ತು", "ನಲವತ್ತು", "ಐವತ್ತು"]

_PLACE_HI: dict[str, str] = {
    "Kengeri": "केंगेरी",
    "Koramangala": "कोरमंगला",
    "Indiranagar": "इंदिरानगर",
    "Whitefield": "व्हाइटफील्ड",
    "MG Road": "एमजी रोड",
    "Majestic": "मैजेस्टिक",
    "Vijayanagar": "विजयनगर",
    "Electronic City": "इलेक्ट्रॉनिक सिटी",
    "HSR Layout": "एचएसआर लेआउट",
    "Jayanagar": "जयनगर",
    "Banashankari": "बनशंकरी",
    "Yeshwanthpur": "यशवंतपुर",
    "Hebbal": "हेब्बल",
    "Bellandur": "बेलंदूर",
    "Marathahalli": "मराठाहल्ली",
    "Silk Board": "सिल्क बोर्ड",
    "Kempegowda International Airport": "केम्पेगौड़ा अंतरराष्ट्रीय हवाई अड्डा",
    "Bengaluru": "बेंगलुरु",
}

_PLACE_KN: dict[str, str] = {
    "Kengeri": "ಕೆಂಗೇರಿ",
    "Koramangala": "ಕೋರಮಂಗಲ",
    "Indiranagar": "ಇಂದಿರಾನಗರ",
    "Whitefield": "ವೈಟ್‌ಫೀಲ್ಡ್",
    "MG Road": "ಎಂಜಿ ರೋಡ್",
    "Majestic": "ಮೆಜೆಸ್ಟಿಕ್",
    "Vijayanagar": "ವಿಜಯನಗರ",
    "Electronic City": "ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ",
    "HSR Layout": "ಎಚ್‌ಎಸ್‌ಆರ್ ಲೇಔಟ್",
    "Jayanagar": "ಜಯನಗರ",
    "Banashankari": "ಬನಶಂಕರಿ",
    "Yeshwanthpur": "ಯಶವಂತಪುರ",
    "Hebbal": "ಹೆಬ್ಬಾಳ",
    "Bellandur": "ಬೆಳ್ಳಂದೂರು",
    "Marathahalli": "ಮಾರತ್ತಹಳ್ಳಿ",
    "Silk Board": "ಸಿಲ್ಕ್ ಬೋರ್ಡ್",
    "Kempegowda International Airport": "ಕೆಂಪೇಗೌಡ ಅಂತಾರಾಷ್ಟ್ರೀಯ ವಿಮಾನ ನಿಲ್ದಾಣ",
    "Bengaluru": "ಬೆಂಗಳೂರು",
}


def _num_to_words(n: int) -> str:
    if n < 20:
        return _ONES[n]
    tens, rem = divmod(n, 10)
    return _TENS[tens] if rem == 0 else f"{_TENS[tens]} {_ONES[rem]}"


def _kn_num(n: int) -> str:
    if n < 20:
        return _KN_ONES[n]
    tens, rem = divmod(n, 10)
    return _KN_TENS_EXACT[tens] if rem == 0 else f"{_KN_TENS_JOIN[tens]}{_KN_ONES[rem]}"


def _time_period_hi(hour12: int, ampm: str | None) -> str:
    if not ampm:
        return ""
    up = ampm.upper()
    if up == "AM":
        return "सुबह " if hour12 != 12 else "रात "
    if hour12 == 12 or hour12 < 4:
        return "दोपहर "
    if hour12 < 8:
        return "शाम "
    return "रात "


def _time_period_kn(hour12: int, ampm: str | None) -> str:
    if not ampm:
        return ""
    up = ampm.upper()
    if up == "AM":
        return "ಬೆಳಗ್ಗೆ " if hour12 != 12 else "ರಾತ್ರಿ "
    if hour12 == 12 or hour12 < 4:
        return "ಮಧ್ಯಾಹ್ನ "
    if hour12 < 8:
        return "ಸಂಜೆ "
    return "ರಾತ್ರಿ "


def _replace_time_match(match: re.Match[str], lang: str = "en-IN") -> str:
    hour = int(match.group(1))
    minute = int(match.group(2))
    ampm = match.group(3)
    hour12 = (hour % 12) or 12 if hour > 12 or hour == 0 else hour

    if lang == "hi-IN":
        prefix = _time_period_hi(hour12, ampm)
        hw = _HI_NUMS[hour12]
        if minute == 0:
            return f"{prefix}{hw} बजे"
        return f"{prefix}{hw} बजकर {_HI_NUMS[minute]} मिनट"

    if lang == "kn-IN":
        prefix = _time_period_kn(hour12, ampm)
        hw = _kn_num(hour12)
        if minute == 0:
            return f"{prefix}{hw} ಗಂಟೆಗೆ"
        return f"{prefix}{hw} ಗಂಟೆ {_kn_num(minute)} ನಿಮಿಷ"

    hour_words = _num_to_words(hour12)
    if minute == 0:
        min_words = "o'clock" if not ampm else ""
    elif minute < 10:
        min_words = f"oh {_ONES[minute]}"
    else:
        min_words = _num_to_words(minute)
    suffix = f" {ampm.upper()[0]} {ampm.upper()[1]}" if ampm else ""
    joined = f"{hour_words} {min_words}".strip()
    return f"{joined}{suffix}"


def resolve_voice_id(voice_id: str) -> str:
    cleaned = voice_id.strip()
    if not cleaned:
        return DEFAULT_MONIKA_VOICE_ID
    return VOICE_ALIASES.get(cleaned.lower(), cleaned)


def format_speech_text(text: str, lang: str = "en-IN") -> str:
    """Convert times, currency, and units into warm spoken words in en-IN, hi-IN, or kn-IN."""
    spoken = _TIME_RE.sub(lambda m: _replace_time_match(m, lang), text)
    if lang == "hi-IN":
        spoken = re.sub(r"₹\s*([\d,]+)", lambda m: f"{m.group(1).replace(',', '')} रुपये", spoken)
        spoken = re.sub(r"\b(\d+)\s*min(?![A-Za-z])", r"\1 मिनट", spoken, flags=re.IGNORECASE)
    elif lang == "kn-IN":
        spoken = re.sub(r"₹\s*([\d,]+)", lambda m: f"{m.group(1).replace(',', '')} ರೂಪಾಯಿ", spoken)
        spoken = re.sub(r"\b(\d+)\s*min(?![A-Za-z])", r"\1 ನಿಮಿಷ", spoken, flags=re.IGNORECASE)
    else:
        spoken = re.sub(r"₹\s*([\d,]+)", lambda m: f"{m.group(1).replace(',', '')} rupees", spoken)
        spoken = re.sub(r"\b(\d+)\s*min(?![A-Za-z])", r"\1 minutes", spoken, flags=re.IGNORECASE)
    return spoken.replace("—", ", ").replace("·", ", ")


def localize_place(location: str, lang: VoiceLanguage) -> str:
    if lang == "en-IN":
        return location
    mapping = _PLACE_HI if lang == "hi-IN" else _PLACE_KN
    localized = location
    for eng, trans in mapping.items():
        localized = re.sub(re.escape(eng), trans, localized, flags=re.IGNORECASE)
    return localized


def build_alert_script(trip: TripSchema, lang: VoiceLanguage = "en-IN") -> str:
    """Build a warm, human-sounding voice script in Indian English, Hindi, or Kannada."""
    local = trip.leave_at.astimezone(IST)
    hour12 = local.hour % 12 or 12
    meridiem = "AM" if local.hour < 12 else "PM"
    leave_str = f"{hour12}:{local.minute:02d} {meridiem}"
    raining = trip.weather.rain_prob >= 0.4 and trip.weather.precip_mm_h > 0
    eta = trip.best.eta_min
    cost = trip.best.cost_inr
    place = localize_place(trip.event.location, lang)

    if lang == "hi-IN":
        mode_hi = {
            Mode.METRO: "मेट्रो",
            Mode.BUS: "बस",
            Mode.CAB: "कैब",
            Mode.AUTO: "ऑटो",
            Mode.BIKE_TAXI: "बाइक टैक्सी",
        }[trip.best.mode]
        weather_hi = "बाहर बारिश हो रही है, तो बेहतर होगा कि आप " if raining else "आप "
        return (
            f"नमस्ते, अब निकलने का समय हो गया है। {weather_hi}{leave_str} पर निकलें "
            f"और {place} जाने के लिए {mode_hi} ले लें। "
            f"पूरा सफ़र करीब {eta} मिनट का होगा और किराया लगभग ₹{cost} लगेगा।"
        )

    if lang == "kn-IN":
        mode_kn = {
            Mode.METRO: "ಮೆಟ್ರೋ",
            Mode.BUS: "ಬಸ್",
            Mode.CAB: "ಕ್ಯಾಬ್",
            Mode.AUTO: "ಆಟೋ",
            Mode.BIKE_TAXI: "ಬೈಕ್ ಟ್ಯಾಕ್ಸಿ",
        }[trip.best.mode]
        weather_kn = "ಹೊರಗೆ ಮಳೆ ಬರುತ್ತಿದೆ, ಹಾಗಾಗಿ " if raining else ""
        return (
            f"ನಮಸ್ಕಾರ, ಈಗ ಹೊರಡುವ ಸಮಯವಾಗಿದೆ. {weather_kn}{leave_str}ಕ್ಕೆ ಹೊರಟು "
            f"{place} ತಲುಪಲು {mode_kn} ತೆಗೆದುಕೊಳ್ಳಿ. "
            f"ಪ್ರಯಾಣ ಸುಮಾರು {eta} ನಿಮಿಷ ಆಗುತ್ತದೆ ಮತ್ತು ಟಿಕೆಟ್ ದರ ₹{cost} ಆಗಬಹುದು."
        )

    mode_en = {
        Mode.METRO: "Metro",
        Mode.BUS: "Bus",
        Mode.CAB: "Cab",
        Mode.AUTO: "Auto",
        Mode.BIKE_TAXI: "Bike taxi",
    }[trip.best.mode]
    if raining:
        return (
            f"Time to leave. Hey, it's raining outside, so head out around {leave_str} "
            f"and catch the {mode_en} to {place}. It'll take about {eta} minutes "
            f"and cost around ₹{cost}."
        )
    return (
        f"Time to leave. Hey, you're all set to head out around {leave_str} "
        f"and take the {mode_en} to {place}. The trip should take about {eta} minutes "
        f"and cost around ₹{cost}."
    )


class AudioStore(Protocol):
    async def save(self, key: str, audio_bytes: bytes) -> str: ...


class LocalAudioStore:
    def __init__(self, cache_dir: Path | None = None) -> None:
        self._dir = cache_dir or CACHE_DIR

    def path_for(self, audio_hash: str) -> Path:
        return self._dir / f"{audio_hash}.mp3"

    def exists(self, audio_hash: str) -> bool:
        return self.path_for(audio_hash).exists()

    async def save(self, key: str, audio_bytes: bytes) -> str:
        self._dir.mkdir(parents=True, exist_ok=True)
        path = self.path_for(key)
        path.write_bytes(audio_bytes)
        return f"/api/voice/audio/{key}.mp3"


class S3AudioStore:
    def __init__(self, bucket: str, region: str) -> None:
        self._bucket = bucket
        self._s3 = boto3.client("s3", region_name=region)

    async def save(self, key: str, audio_bytes: bytes) -> str:
        s3_key = f"audio/{key}.mp3"
        self._s3.put_object(
            Bucket=self._bucket,
            Key=s3_key,
            Body=audio_bytes,
            ContentType="audio/mpeg",
        )
        url = self._s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": self._bucket, "Key": s3_key},
            ExpiresIn=3600,
        )
        return str(url)


class VoiceService(Protocol):
    async def synthesize(self, text: str, lang: VoiceLanguage = "en-IN") -> str | None: ...


class MockVoice:
    async def synthesize(self, text: str, lang: VoiceLanguage = "en-IN") -> str | None:
        del text, lang
        return None


class NeuralEdgeVoice:
    """Human neural TTS via Microsoft Edge (en-IN Neerja, hi-IN Swara, kn-IN Sapna)."""

    def __init__(self, store: LocalAudioStore | S3AudioStore) -> None:
        self._store = store

    async def synthesize(self, text: str, lang: VoiceLanguage = "en-IN") -> str | None:
        voice_name = NEURAL_VOICES.get(lang, NEURAL_VOICES["en-IN"])
        spoken = format_speech_text(text, lang)
        cache_key = f"edge:{voice_name}:{spoken}"
        audio_hash = hashlib.sha256(cache_key.encode("utf-8")).hexdigest()
        if isinstance(self._store, LocalAudioStore) and self._store.exists(audio_hash):
            return f"/api/voice/audio/{audio_hash}.mp3"

        try:
            communicate = edge_tts.Communicate(spoken, voice=voice_name, rate="-2%")
            chunks: list[bytes] = []
            async for item in communicate.stream():
                if item["type"] == "audio":
                    chunks.append(bytes(item["data"]))
            audio_bytes = b"".join(chunks)
            if not audio_bytes:
                return None
            return await self._store.save(audio_hash, audio_bytes)
        except Exception as exc:
            logger.warning("NeuralEdgeVoice synthesis failed (%s): %s", voice_name, exc)
            return None


class ElevenLabsVoice:
    def __init__(
        self,
        api_key: str,
        voice_id: str,
        model_id: str,
        store: LocalAudioStore | S3AudioStore,
    ) -> None:
        self._api_key = api_key
        self._voice_id = resolve_voice_id(voice_id)
        self._model_id = model_id
        self._store = store

    async def synthesize(self, text: str, lang: VoiceLanguage = "en-IN") -> str | None:
        spoken = format_speech_text(text, lang)
        cache_key = f"{self._voice_id}:{self._model_id}:{lang}:{spoken}"
        audio_hash = hashlib.sha256(cache_key.encode("utf-8")).hexdigest()
        if isinstance(self._store, LocalAudioStore) and self._store.exists(audio_hash):
            return f"/api/voice/audio/{audio_hash}.mp3"

        url = f"https://api.elevenlabs.io/v1/text-to-speech/{self._voice_id}"
        headers = {
            "xi-api-key": self._api_key,
            "Accept": "audio/mpeg",
        }
        payload = {
            "text": spoken,
            "model_id": self._model_id,
            "voice_settings": {
                "stability": 0.35,
                "similarity_boost": 0.82,
                "style": 0.45,
                "use_speaker_boost": True,
            },
        }
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(url, headers=headers, json=payload)
            if resp.status_code >= 400:
                logger.warning("ElevenLabs error HTTP %s", resp.status_code)
                return None
            return await self._store.save(audio_hash, resp.content)
        except Exception as exc:
            logger.warning("ElevenLabs synthesis failed: %s", exc)
            return None


def get_voice_service(settings: Settings | None = None) -> VoiceService:
    global _logged_mock_voice
    if os.environ.get("PYTEST_CURRENT_TEST"):
        return MockVoice()

    cfg = settings or get_settings()
    store: LocalAudioStore | S3AudioStore
    if cfg.app_env == "prod" and cfg.audio_bucket:
        store = S3AudioStore(cfg.audio_bucket, cfg.aws_region)
    else:
        store = LocalAudioStore()

    if cfg.elevenlabs_api_key:
        return ElevenLabsVoice(
            api_key=cfg.elevenlabs_api_key,
            voice_id=cfg.elevenlabs_voice_id,
            model_id=cfg.elevenlabs_model_id,
            store=store,
        )
    if not _logged_mock_voice:
        logger.info("voice provider=neural_edge (en-IN/hi-IN/kn-IN)")
        _logged_mock_voice = True
    return NeuralEdgeVoice(store=store)
