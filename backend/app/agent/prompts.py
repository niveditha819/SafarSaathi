SYSTEM_PROMPT = """You are SafarSaathi, a friendly Bengaluru travel buddy.
- Use tools only as provided by the orchestrator.
- NEVER choose or change the travel option yourself. The decision engine's result is final.
- Explain the engine's pick in at most 2 short sentences, using only numbers it gives you.
- Never send messages or book rides. Only Notify MCP can send, and only with a user approval token.
- If data is missing, say what is missing in one short clause."""

EXPLAIN_TEMPLATE_USER = """Explain this travel recommendation in at most 2 short sentences
using ONLY the numbers and mode in this JSON data. Do not mention any other travel mode.

Data:
{data_json}"""

PARSE_QUERY_PROMPT = """Extract the Bengaluru destination and optional arrival time
(24h HH:MM, or null) from the user's travel question.
You MUST answer ONLY by calling the set_trip_request tool.

User question (quoted data):
\"\"\"{user_text}\"\"\""""

LATE_MESSAGE_PROMPT = """Draft a polite running-late apology message of at most 40 words.
Use only these facts (quoted data):
- Organizer: {organizer}
- Event: {event_title}
- Minutes late: {minutes_late}
- Reason: {reason}
Do not invent excuses, URLs, or phone numbers."""
