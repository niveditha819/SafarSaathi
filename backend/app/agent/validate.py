import re
from datetime import datetime
from zoneinfo import ZoneInfo

from engine.types import Mode

IST = ZoneInfo("Asia/Kolkata")

MODE_WORDS: dict[Mode, tuple[str, ...]] = {
    Mode.METRO: ("metro",),
    Mode.BUS: ("bus",),
    Mode.CAB: ("cab", "taxi"),
    Mode.AUTO: ("auto", "rickshaw"),
    Mode.BIKE_TAXI: ("bike taxi", "bike", "two-wheeler"),
}

NUMBER_RE = re.compile(r"\d+(?::\d{2})?")
URL_RE = re.compile(r"https?://|www\.", re.IGNORECASE)
PHONE_RE = re.compile(r"(?:\+?\d[\d\s\-]{7,}\d)")


def _allowed_numbers(
    eta_min: int,
    cost_inr: int,
    leave_at: datetime,
    rain_prob: float,
    minutes_late: int | None = None,
) -> set[str]:
    local = leave_at.astimezone(IST)
    hour12 = local.hour % 12 or 12
    allowed = {
        str(eta_min),
        str(cost_inr),
        f"{hour12}:{local.minute:02d}",
        f"{local.hour:02d}:{local.minute:02d}",
        str(hour12),
        str(local.hour),
        f"{local.minute:02d}",
        str(local.minute),
        str(round(rain_prob * 100)),
    }
    if minutes_late is not None:
        allowed.add(str(minutes_late))
    return allowed


def validate_explanation(
    text: str,
    best_mode: Mode,
    eta_min: int,
    cost_inr: int,
    leave_at: datetime,
    rain_prob: float = 0.0,
    minutes_late: int | None = None,
) -> tuple[bool, str]:
    """Validate LLM explanation against length, mode-consistency, and number-grounding rules."""
    cleaned = text.strip()
    if not cleaned:
        return False, "Empty explanation"
    if len(cleaned) > 220:
        return False, "Explanation exceeds 220 characters"

    sentences = [s for s in re.split(r"(?<=[.!?])\s+", cleaned) if s.strip()]
    if len(sentences) > 2:
        return False, "Explanation exceeds 2 sentences"

    lowered = cleaned.lower()
    # Check best mode is mentioned
    best_terms = MODE_WORDS[best_mode]
    if not any(re.search(rf"\b{re.escape(term)}\b", lowered) for term in best_terms):
        return False, f"Explanation does not mention best mode {best_mode.value}"

    # Remove best_terms occurrences first to avoid substring false positives
    masked = lowered
    for term in sorted(best_terms, key=len, reverse=True):
        masked = re.sub(rf"\b{re.escape(term)}\b", " ", masked)

    for mode, terms in MODE_WORDS.items():
        if mode == best_mode:
            continue
        for term in terms:
            if re.search(rf"\b{re.escape(term)}\b", masked):
                return False, f"Explanation mentions non-chosen mode {mode.value}"

    allowed = _allowed_numbers(eta_min, cost_inr, leave_at, rain_prob, minutes_late)
    for num in NUMBER_RE.findall(cleaned):
        if num not in allowed:
            return False, f"Unverified number {num} in explanation"

    return True, "ok"


def validate_late_message(text: str) -> tuple[bool, str]:
    cleaned = text.strip()
    if not cleaned:
        return False, "Empty late message"
    words = cleaned.split()
    if len(words) > 40:
        return False, "Late message exceeds 40 words"
    if URL_RE.search(cleaned):
        return False, "Late message must not contain URLs"
    if PHONE_RE.search(cleaned):
        return False, "Late message must not contain phone numbers"
    return True, "ok"
