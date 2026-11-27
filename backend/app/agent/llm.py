import logging
import time
from typing import Any

from anthropic import AsyncAnthropic

from app.settings import get_settings

logger = logging.getLogger(__name__)


class LlmClient:
    """Thin wrapper around Anthropic AsyncAnthropic with demo-mode guard and safe fallbacks."""

    def __init__(self, client: AsyncAnthropic | None = None) -> None:
        self._client = client

    def available(self) -> bool:
        settings = get_settings()
        return (not settings.demo_mode) and bool(settings.anthropic_api_key or self._client)

    def _get_client(self) -> AsyncAnthropic:
        if self._client is not None:
            return self._client
        settings = get_settings()
        return AsyncAnthropic(api_key=settings.anthropic_api_key, timeout=15.0)

    async def complete_text(self, system: str, user_message: str) -> str | None:
        if not self.available():
            return None
        settings = get_settings()
        started = time.perf_counter()
        try:
            resp = await self._get_client().messages.create(
                model=settings.anthropic_model,
                max_tokens=300,
                temperature=0.2,
                system=system,
                messages=[{"role": "user", "content": user_message}],
            )
            latency_ms = round((time.perf_counter() - started) * 1000, 1)
            logger.info("llm.complete_text latency_ms=%s", latency_ms)
            parts = [b.text for b in resp.content if getattr(b, "type", "") == "text"]
            text = " ".join(parts).strip()
            return text or None
        except Exception as exc:
            logger.warning("llm.complete_text failed: %s", exc)
            return None

    async def parse_with_tool(
        self,
        system: str,
        user_message: str,
        tool_name: str,
        tool_schema: dict[str, Any],
    ) -> dict[str, Any] | None:
        if not self.available():
            return None
        settings = get_settings()
        started = time.perf_counter()
        try:
            resp = await self._get_client().messages.create(
                model=settings.anthropic_model,
                max_tokens=300,
                temperature=0.0,
                system=system,
                tools=[
                    {
                        "name": tool_name,
                        "description": "Extract destination and optional arrival time.",
                        "input_schema": tool_schema,
                    }
                ],
                tool_choice={"type": "tool", "name": tool_name},
                messages=[{"role": "user", "content": user_message}],
            )
            latency_ms = round((time.perf_counter() - started) * 1000, 1)
            logger.info("llm.parse_with_tool latency_ms=%s", latency_ms)
            for block in resp.content:
                if (
                    getattr(block, "type", "") == "tool_use"
                    and getattr(block, "name", "") == tool_name
                ):
                    inp = getattr(block, "input", None)
                    if isinstance(inp, dict):
                        return dict(inp)
            return None
        except Exception as exc:
            logger.warning("llm.parse_with_tool failed: %s", exc)
            return None
