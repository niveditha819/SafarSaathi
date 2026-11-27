from datetime import date, datetime
from zoneinfo import ZoneInfo

from app.settings import get_settings

IST = ZoneInfo("Asia/Kolkata")
_override_clock: str | None = None


def set_demo_clock(hhmm: str | None) -> None:
    """Override the demo clock (HH:MM) in memory for demo fast-forward."""
    global _override_clock
    _override_clock = hhmm


def reset_demo_clock() -> None:
    """Clear any fast-forward override so demo_clock falls back to settings."""
    global _override_clock
    _override_clock = None


def _parse_hhmm(hhmm: str) -> tuple[int, int]:
    parts = hhmm.strip().split(":")
    if len(parts) != 2:
        raise ValueError(f"Invalid HH:MM clock string: {hhmm!r}")
    hour = int(parts[0])
    minute = int(parts[1])
    if not (0 <= hour <= 23 and 0 <= minute <= 59):
        raise ValueError(f"Out of range HH:MM clock string: {hhmm!r}")
    return hour, minute


def now(base_date: date | None = None) -> datetime:
    """Return current tz-aware IST datetime, honouring demo_mode + demo_clock."""
    settings = get_settings()
    real_now = datetime.now(IST)
    target_date = base_date or real_now.date()

    if settings.demo_mode:
        clock_str = _override_clock if _override_clock is not None else settings.demo_clock
        if clock_str:
            hour, minute = _parse_hhmm(clock_str)
            return datetime(
                target_date.year,
                target_date.month,
                target_date.day,
                hour,
                minute,
                tzinfo=IST,
            )

    if base_date is not None:
        return datetime(
            base_date.year,
            base_date.month,
            base_date.day,
            real_now.hour,
            real_now.minute,
            real_now.second,
            tzinfo=IST,
        )
    return real_now


def today_at(hhmm: str, base_date: date | None = None) -> datetime:
    """Build a tz-aware IST datetime for today's date (or base_date) at HH:MM."""
    ref_date = base_date or now().date()
    hour, minute = _parse_hhmm(hhmm)
    return datetime(ref_date.year, ref_date.month, ref_date.day, hour, minute, tzinfo=IST)
