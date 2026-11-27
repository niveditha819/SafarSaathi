# SafarSaathi

**Know when to leave. Know how to go.**

SafarSaathi is an AI travel buddy for Bengaluru commuters built by **Team 4 BIT** (JSS Academy of Technical Education · Track 1 · Team ID `92598f0d`) for **wHACKiest 2026** (Ramaiah Institute of Technology / CodeRIT). It reads your Google Calendar, checks live traffic, rain, Namma Metro GTFS timings, and ride fares, picks the optimal mode with a **deterministic Python engine**, explains it concisely with Claude, speaks alerts via ElevenLabs, and sends running-late apology emails **only after explicit user approval**.

### Team 4 BIT

| Role | Name | USN |
| --- | --- | --- |
| Lead | Niveditha HN | `1JS25IS075` |
| Member | Khushbu Kumari | `1JS25IS054` |
| Member | Pooja Shakar Nagarkatte | `1JS25IS081` |
| Member | Pavanashree N | `1JS25IS080` |

## Core invariants

1. **Code decides, AI explains:** Option filtering, scoring, leave-at calculation, and late detection live exclusively in `backend/engine/` (pure Python, zero network/LLM). Claude only explains the chosen option using validated numbers.
2. **Nothing is sent without approval:** Outbound Gmail messages require a single-use, body-bound HMAC-SHA256 approval token verified inside `notify_server.send_email`.
3. **Demo mode works with zero keys:** With `DEMO_MODE=true`, all providers run on shared fixtures (`backend/fixtures/rainy_morning.json` and `data/gtfs/fixture/`).

## Quick start (Demo mode)

```bash
# 1. Copy env defaults
cp .env.example .env

# 2. Install dependencies
make setup

# 3. Run backend (:8000) + frontend (:5173)
make demo
```

On Windows without GNU `make`, use:
```powershell
npm install
npm --prefix frontend install
python -m uv --directory backend sync --python python
npm run demo
```

## Verification

- Backend tests: `backend/.venv/Scripts/pytest.exe backend/tests` (or `uv --directory backend run pytest`)
- Frontend tests: `npm --prefix frontend test`
- Lint & type-check: `make lint`

## Documentation & Architecture

- [Product Requirements & Architecture Diagrams](PRD.md)
- [Single Source of Truth](context.md)
- [UI Design System](design-system.md)
- [3-Minute Stage Demo Script](docs/DEMO_SCRIPT.md)
- [AWS Deployment Guide (SAM + Amplify)](docs/DEPLOY.md)
