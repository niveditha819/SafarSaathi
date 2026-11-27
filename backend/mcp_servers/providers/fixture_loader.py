import json
from functools import lru_cache
from pathlib import Path
from typing import Any

FIXTURE_PATH = Path(__file__).resolve().parents[2] / "fixtures" / "rainy_morning.json"


@lru_cache(maxsize=1)
def load_rainy_morning_fixture() -> dict[str, Any]:
    """Load the shared demo scenario fixture once."""
    data = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("rainy_morning.json must be a JSON object")
    return data
