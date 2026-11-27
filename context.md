# context.md — SafarSaathi Single Source of Truth

> **Precedence:** context.md > design-system.md > phase file > PRD.md. If PRD.md and this file differ (e.g. exact formulas), **this file wins**.

> **Agent instruction (read first, every time):** This file is the contract for the whole project. Before writing any code, read this file completely, then read `design-system.md` (for any UI work) and the current phase file. Never contradict this file. If a task seems to need a change here, stop and propose the change instead of silently diverging. After finishing a phase, update **§14 Phase Tracker** and **§15 Decision Log**.

---

## 1. Product in one paragraph

**SafarSaathi** ("journey companion") is an AI travel buddy for Bengaluru commuters. It reads the user's Google Calendar, checks live traffic, rain, metro timings and ride prices, and tells them **when to leave and how to go** in one card. Example: *"It's raining. Leave at 9:05 and take the metro. 38 min, ₹45."* It speaks the alert with ElevenLabs voice. If the user is running late, it drafts an apology message that is **sent only after the user approves**. It is built by Team 4 BIT (JSS Academy of Technical Education) for wHACKiest 2026.

## 2. Non-negotiable rules (invariants)

1. **Code decides, AI explains.** The travel option is picked only by the deterministic Python engine in `backend/engine/`. The LLM never chooses or changes the pick. It only explains, in at most 2 sentences, using only numbers the engine returned.
2. **Nothing is sent without approval.** Email sending works only with a valid one-time HMAC approval token (see §9). No auto-booking in the MVP.
3. **Demo mode always works.** With `DEMO_MODE=true` the full app runs **with zero API keys**, using fixture data (the "rainy morning" scenario: today 08:40 IST via `DEMO_CLOCK`, 10:00 AM DBMS class in Koramangala, rain, cab surge → "Leave at 9:05 AM, take the metro"). All code gets the current time from `app/services/clock.py::now()`, never `datetime.now()` directly. Every external integration has a mock provider.
4. **One city:** Bengaluru. Time zone `Asia/Kolkata` everywhere. Currency is INR, shown as `₹` with no decimals.
5. **Never commit secrets.** Keys live only in `.env` (git-ignored) locally and in AWS Secrets Manager/SSM in the cloud. `.env.example` lists every variable with an empty value.
6. **Do only the current phase.** Don't build features from later phases, and don't refactor earlier phases unless the phase file says so.
7. **Every phase ends green:** lint passes, type-check passes, tests pass, and the app starts.

## 3. Tech stack (fixed — do not substitute)

| Layer | Choice |
| --- | --- |
| Frontend | React 18 + TypeScript + Vite, Tailwind CSS **v4** (via `@tailwindcss/vite`), React Router v6, TanStack Query v5, lucide-react icons, `@fontsource-variable/inter` |
| Frontend tests | Vitest + React Testing Library + jsdom |
| Backend | Python **3.12**, FastAPI, Uvicorn, Pydantic v2, pydantic-settings, httpx |
| Backend tooling | `uv` for env/deps (fallback: `pip` + `venv`), pytest, pytest-asyncio, ruff, mypy |
| AI | Anthropic Python SDK (`anthropic`), Claude via Messages API with tool use. Model from env `ANTHROPIC_MODEL` |
| Tools (MCP) | `fastmcp` (Python). Servers: route, weather, transit, ride, notify, calendar |
| Decision engine | Pure Python package `backend/engine/` — **no network, no I/O, no LLM** |
| Database | Amazon DynamoDB (single table `safarsaathi`). Local/demo: in-memory repository with the same interface |
| Scheduler | Local/demo: APScheduler in-process. Cloud: Amazon EventBridge Scheduler |
| Voice | ElevenLabs TTS (mock: returns a bundled sample or uses the browser `speechSynthesis` fallback) |
| Email | Gmail API `gmail.send` (mock: writes to the in-memory outbox) |
| Maps | Google Maps Routes API + Geocoding API (mock: fixtures) |
| Weather | Open-Meteo (no key needed; mock: fixtures) |
| Metro | GTFS static feed in `data/gtfs/` (mock: small fixture GTFS) |
| Ride prices | Fare table (`backend/config/fares_bengaluru.json`) + screenshot OCR (Claude vision) |
| Hosting | AWS Lambda (Mangum adapter) for the API, AWS Amplify for the frontend, region `ap-south-1` |
| IaC | AWS SAM (`infra/template.yaml`) |

## 4. Repository layout (must match exactly)

```
safarsaathi/
├── context.md                 # this file (copied from the build kit)
├── design-system.md           # UI spec (copied from the build kit)
├── PRD.md
├── .env.example
├── .gitignore
├── Makefile                   # dev, test, lint shortcuts
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── public/
│   │   └── images/
│   │       └── header.jpg     # HEADER PHOTO goes here (added later)
│   └── src/
│       ├── main.tsx
│       ├── App.tsx            # routes
│       ├── index.css          # Tailwind import + @theme tokens
│       ├── config/brand.ts    # brand constants incl. HEADER_IMAGE
│       ├── lib/               # api.ts, format.ts, types.ts
│       ├── hooks/             # useNextTrip.ts, useRules.ts, ...
│       ├── components/
│       │   ├── layout/        # AppShell, TopNav, HeaderHero, Footer
│       │   ├── trip/          # TripCard, OptionRow, ModeIcon, LeaveAtBadge
│       │   ├── alerts/        # LeaveNowModal, LateMessageSheet
│       │   └── ui/            # Button, Card, Badge, Skeleton, Toggle, Input, EmptyState
│       ├── pages/             # Dashboard, Compare, History, Settings, Onboarding, NotFound
│       ├── mocks/             # fixtures for UI-only phases
│       └── test/              # setup.ts + component tests
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py            # FastAPI app factory, CORS, routers
│   │   ├── settings.py        # pydantic-settings, reads .env
│   │   ├── deps.py
│   │   ├── models.py          # Pydantic API schemas (see §8)
│   │   ├── routers/           # trips.py, rules.py, messages.py, history.py, jobs.py, rides.py, health.py
│   │   ├── agent/             # orchestrator.py, prompts.py, validate.py, mcp_clients.py
│   │   ├── services/          # scheduler.py, voice.py, push.py, approval.py
│   │   └── repo/              # base.py (interface), memory.py, dynamo.py
│   ├── engine/                # types.py, options.py, filters.py, scoring.py, leave_at.py, late.py, decide.py
│   ├── mcp_servers/           # route_server.py, weather_server.py, transit_server.py, ride_server.py, notify_server.py, calendar_server.py
│   │   └── providers/         # real + mock provider per integration
│   ├── config/                # fares_bengaluru.json, weights.json, reliability.json
│   ├── fixtures/              # demo scenario JSON (rainy_morning.json, ...)
│   └── tests/
├── data/gtfs/                 # GTFS feed (fixture subset committed; full feed git-ignored)
└── infra/template.yaml
```

## 5. Environment variables (`.env.example`)

```
# --- mode ---
DEMO_MODE=true                 # true = no keys needed, fixtures everywhere
APP_ENV=local                  # local | prod
DEMO_CLOCK=08:40               # demo mode pretends it is this IST time today (blank = real clock)
TZ=Asia/Kolkata
FRONTEND_ORIGIN=http://localhost:5173
VITE_API_BASE_URL=http://localhost:8000/api

# --- AI ---
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-5-5   # any current Claude model id

# --- Data / MCP (prod URLs blank = in-memory) ---
GTFS_DIR=data/gtfs/fixture
MCP_ROUTE_URL=
MCP_WEATHER_URL=
MCP_TRANSIT_URL=
MCP_RIDE_URL=
MCP_NOTIFY_URL=
MCP_CALENDAR_URL=

# --- Google ---
GOOGLE_MAPS_API_KEY=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REFRESH_TOKEN=          # dev shortcut for a single demo user

# --- Voice ---
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
ELEVENLABS_MODEL_ID=eleven_multilingual_v2

# --- Web Push ---
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:team4bit@example.com
VITE_VAPID_PUBLIC_KEY=

# --- Security ---
APPROVAL_SECRET=change-me-32-bytes-min

# --- AWS (prod only) ---
AWS_REGION=ap-south-1
DDB_TABLE=safarsaathi
USE_DYNAMO=false
AUDIO_BUCKET=
SECRETS_ID=                    # Secrets Manager secret name/ARN (prod)
SCHEDULER_ROLE_ARN=
SCHEDULED_FUNCTION_ARN=
VITE_ENABLE_SW=false
```

**Rule:** each integration uses its real provider only when `DEMO_MODE=false` **and** its key is present. Otherwise it uses the mock and logs `provider=mock` once at startup.

## 6. Domain vocabulary (use these exact names)

- `Mode` enum: `METRO`, `BUS`, `CAB`, `AUTO`, `BIKE_TAXI`
- `TripState` enum: `PLANNED`, `ALERT_SCHEDULED`, `ALERTED`, `EN_ROUTE`, `RUNNING_LATE`, `AWAITING_APPROVAL`, `ARRIVED`, `CANCELLED`
- `MessageStatus` enum: `DRAFTED`, `PENDING_APPROVAL`, `APPROVED`, `SENT`, `FAILED`, `CANCELLED`, `EXPIRED`
- `PriceSource`: `ocr`, `table`, `gtfs`, `fixture`
- `ReasonCode`: `FASTEST`, `CHEAPEST`, `RAIN_SAFE`, `SURGE_AVOIDED`, `MOST_RELIABLE`, `OVER_BUDGET`, `PREFERRED_MODE`

## 7. Decision engine spec (implement exactly)

`door_to_door = access_walk + wait + in_vehicle + egress_walk` (minutes, ints). For METRO, `wait` = 2 (platform margin) because the user is timed to a specific train. The METRO raw option carries `departures: list[datetime]` (sorted, from GTFS).

**Hard filters, in order:**
1. Mode in `avoid_modes` → drop.
2. `BIKE_TAXI` when raining and `rain_avoid_two_wheeler` → drop.
3. `walk_min > max_walk_min` → drop.
4. `cost_inr > max_budget_inr` → drop. *If nothing survives, restore the budget-filtered options and add `OVER_BUDGET`.*
5. On-time: compute each option's `leave_at` (below). If at least one option has `leave_at >= now`, drop those with `leave_at < now` (reason `"Leave time already passed"`). If none do, keep all (the trip is already late). METRO with no feasible train → drop (`"No train arrives in time"`).

Raining = `rain_prob >= 0.4 and precip_mm_h > 0`. Rain intensity = `min(1, precip_mm_h / 5)` if raining, else `0`.

**Score (lower is better):** `score = wt*T + wc*C + wr*R + ww*W + wp*P`, rounded to 4 decimals.
- `T`, `C` = min-max normalised ETA and cost across the **surviving** options (0 if all are equal)
- `R = 1 − reliability[mode][period]`, with period ∈ `offpeak | peak | peak_rain`, determined from `now`. Peak = 08:00–11:00 and 17:00–21:00 IST (end exclusive); `peak_rain` = peak and raining; off-peak rain uses `offpeak`
- `W = rain_exposure[mode] * rain_intensity`
- `P = 0` if mode is preferred, else `0.2`
- Default weights (`config/weights.json`): `t=0.40, c=0.30, r=0.15, w=0.10, p=0.05`
- Reliability (`config/reliability.json`): METRO .95/.95/.93 · BUS .75/.60/.50 · CAB .85/.65/.50 · AUTO .85/.70/.55 · BIKE_TAXI .90/.80/.60
- Rain exposure: METRO .2 · BUS .4 · CAB 0 · AUTO .3 · BIKE_TAXI 1.0

**Tie-break** (scores within 0.02): earlier arrival → lower cost → higher reliability → order `METRO, BUS, AUTO, BIKE_TAXI, CAB`.

**Reason codes** for the chosen option (all that apply, in this order): `FASTEST` (lowest ETA among survivors) · `CHEAPEST` (lowest cost) · `RAIN_SAFE` (raining and `rain_exposure[best] <= 0.2`) · `SURGE_AVOIDED` (best is not surging and some surviving or filtered option has `surge=true`) · `MOST_RELIABLE` (highest reliability) · `PREFERRED_MODE` (best in preferred) · `OVER_BUDGET` (budget filter relaxed).

**Leave-at:** non-metro `leave_at = start − door_to_door − buffer_min`. METRO: pick the **latest** departure `d` with `d + in_vehicle + egress_walk <= start − buffer_min`; then `leave_at = d − access_walk − 2`.

**Late:** `late = now + eta_remaining > start + 2 min`. `minutes_late` is rounded up to the next 5.

**Golden test (must pass):** rainy morning, peak, rain intensity 0.4, metro preferred, options METRO 38 min/₹45, AUTO 47/₹180, CAB 52/₹320 (`surge=true`), BIKE_TAXI 35/₹110 → bike removed by the rain rule; scores METRO **0.0185**, AUTO **0.4939**, CAB **0.7850**; pick METRO with reasons including `RAIN_SAFE`, `SURGE_AVOIDED`, `CHEAPEST`. Golden metro legs: access 8, wait 2, in-vehicle 23, egress 5; departures 08:54, 09:04, 09:14, 09:24, 09:34; now 08:40; start 10:00; buffer 5 → train 09:24 → **leave_at 09:14**.

**Demo fixture (shows the pitch line):** metro access 7, wait 2, in-vehicle 24, egress 5 (= 38 min); departures every 10 min from 08:44; demo rules buffer 10 → train 09:14 → **Leave at 9:05 AM**.

## 8. API contract (backend ↔ frontend)

Base `/api`. JSON in camelCase (Pydantic `alias_generator=to_camel`, `populate_by_name=True`). Datetimes are ISO 8601 with a `+05:30` offset.

```ts
type Mode = "METRO" | "BUS" | "CAB" | "AUTO" | "BIKE_TAXI";
interface TravelOption { mode: Mode; etaMin: number; walkMin: number; waitMin: number; costInr: number;
  reliability: number; score: number | null; surge: boolean; priceSource: "ocr"|"table"|"gtfs"|"fixture";
  excludedReason?: string | null; }
interface TripEvent { id: string; title: string; start: string; location: string; organizerEmail?: string | null; }
interface Trip { tripId: string; state: TripState; event: TripEvent; best: TravelOption; leaveAt: string;
  explanation: string; reasonCodes: ReasonCode[]; options: TravelOption[]; weather: { rainProb: number; precipMmH: number };
  missing: string[]; updatedAt: string; }
interface Rules { maxBudgetInr: number; preferredModes: Mode[]; avoidModes: Mode[]; bufferMin: number;
  maxWalkMin: number; rainAvoidTwoWheeler: boolean; voiceEnabled: boolean; homeLabel: string; }
interface LateMessage { msgId: string; tripId: string; to: string; subject: string; body: string; status: MessageStatus; minutesLate: number; }
interface HistoryItem { ts: string; action: string; detail: string; }
```

| Method | Path | Returns |
| --- | --- | --- |
| GET | `/api/health` | `{status:"ok", demoMode:boolean, providers:{...}}` |
| GET | `/api/trips/next` | `Trip` |
| GET | `/api/events/today` | `TripEvent[]` |
| POST | `/api/trips/ask` `{text}` | `Trip` |
| POST | `/api/trips/{id}/left` · `/arrived` | `Trip` |
| POST | `/api/trips/{id}/simulate-late` *(demo only)* | `LateMessage` |
| GET/PUT | `/api/rules` | `Rules` |
| GET | `/api/messages/pending` | `LateMessage \| null` |
| PATCH | `/api/messages/{id}` `{body}` | `LateMessage` |
| POST | `/api/messages/{id}/approve` · `/cancel` | `LateMessage` |
| GET | `/api/history` | `HistoryItem[]` |
| POST | `/api/rides/screenshot` (multipart) | `TravelOption[]` |
| GET | `/api/voice/alert/{tripId}` | `{audioUrl: string \| null, text: string}` |
| POST | `/api/jobs/run` `{tripId, job}` | `{ok:true}` *(internal)* |
| GET | `/api/alerts/active` | `{type:"LEAVE_NOW"\|"LATE", tripId, firedAt} \| null` |
| POST | `/api/alerts/{tripId}/snooze` `{minutes}` | `Trip` |
| POST | `/api/push/subscribe` (Web Push subscription JSON) | `{ok:true}` |
| POST | `/api/demo/fast-forward` `{to:"HH:MM"}` *(demo only)* | `{now}` |
| POST | `/api/demo/reset` *(demo only)* | `{ok:true}` |
| GET | `/api/voice/audio/{hash}.mp3` | audio/mpeg |

Errors: `{"error": {"code": "STRING", "message": "human text"}}` with the correct HTTP status.

## 9. Approval token

`token = base64url(HMAC_SHA256(APPROVAL_SECRET, f"{msg_id}|{user_id}|{sha256(body)}|{expiry_epoch}")) + "." + expiry_epoch`. The token is valid for 10 minutes and single-use (stored as used in the repo). `notify_server.send_email` rejects a missing, expired, reused or body-mismatched token with `APPROVAL_REQUIRED`.

## 10. Agent rules

- The orchestrator calls MCP tools through `fastmcp.Client`. In local/demo it uses the **in-memory transport** (`Client(server_instance)`); in prod it uses HTTP URLs from env.
- The order is fixed in code: calendar → (route, weather, transit, ride in parallel via `asyncio.gather`) → `engine.decide()` → Claude explanation → validation.
- `validate.py`: reject any explanation that names a mode other than `best.mode`, contains a number not present in the engine result, or is longer than 2 sentences / 220 characters. On rejection, or if there is no API key, use the template: `"Leave at {h:mm} and take the {mode}. {eta} min, ₹{cost}."` (prefix `"It's raining. "` when raining).
- Max 8 tool calls and a 20 s total timeout per request.

## 11. UI rules (summary — full spec in `design-system.md`)

- Professional, calm, trustworthy; built on an 8-pt spacing grid; Inter font.
- **Every page shows the `TopNav` plus a `HeaderHero` section.** The hero uses the photo at `frontend/public/images/header.jpg` via `HEADER_IMAGE` in `src/config/brand.ts`. If the file is missing, it shows a branded gradient — **never a broken image**.
- Colours come from tokens only (no raw hex in components).
- Fully responsive (360 px → 1440 px), keyboard-accessible, WCAG AA contrast, visible focus rings.
- Every data view has loading (skeleton), empty and error states.

## 12. Coding conventions

- **TypeScript:** `strict: true`; no `any`; function components; named exports, except page components (default export); `@/` alias → `src/`.
- **Python:** type hints everywhere; `ruff` + `mypy --strict` on `engine/`; pure functions in `engine/`; async I/O in services and MCP.
- **Tests:** engine ≥ 95% line coverage; every router has at least one happy-path test; components have smoke tests.
- **Commits:** `phase-N: <summary>` (Conventional style allowed).
- No `console.log` or `print` left in committed code (use `logging`).

## 13. Commands (Makefile targets)

| Command | Does |
| --- | --- |
| `make setup` | install frontend (`npm ci` / `npm install`) and backend (`uv sync`) deps |
| `make dev` | run backend on :8000 and frontend on :5173 together |
| `make test` | backend pytest + frontend vitest |
| `make lint` | ruff + mypy + eslint + `tsc --noEmit` |
| `make demo` | `DEMO_MODE=true make dev` |

## 14. Phase Tracker (agent: update after each phase)

| Phase | Title | Status | Notes |
| --- | --- | --- | --- |
| 0 | Repo scaffold & tooling | ✅ Done | Ruff, mypy, pytest, eslint, tsc, vitest, :8000 & :5173 green |
| 1 | UI shell, design system & header | ✅ Done | TopNav, HeaderHero, all 6 pages on mock data, 17 Vitest tests green |
| 2 | Decision engine | ✅ Done | Golden test (0.0185 / 0.4939 / 0.785, 09:14 & 09:05), 99% cov, mypy --strict |
| 3 | MCP servers: route & weather | ✅ Done | Mock + Google/Open-Meteo providers, clock.py, rainy_morning.json |
| 4 | MCP servers: transit, ride & notify | ✅ Done | GTFS index + fixture feed, fare table + OCR, approval-gated notify |
| 5 | Backend API & repository | ✅ Done | MemoryRepo + DynamoRepo (moto), McpHub, planner, all /api routers |
| 6 | AI agent orchestrator & calendar | ✅ Done | Calendar MCP, LlmClient, validate.py, Orchestrator + fallbacks |
| 7 | Frontend ↔ backend integration | ✅ Done | TanStack Query hooks, api.ts, live pages, MSW v2 integration tests |
| 8 | Alerts, voice, running-late & approval | ✅ Done | ElevenLabs/mock voice, APScheduler/EventBridge, Web Push SW, fast-forward |
| 9 | Polish, accessibility & demo mode | ✅ Done | ErrorBoundary, Shift+D presenter mode, README & DEMO_SCRIPT, offline banner |
| 10 | AWS deployment | ⚠️ Done with known issues | SAM template, Lambda handler, Amplify config, scripts & DEPLOY.md ready; live AWS deploy & `sam build` pending user AWS/SAM CLI |

Status values: ⬜ Not started · 🟨 In progress · ✅ Done · ⚠️ Done with known issues (list them).

## 15. Decision Log (append-only)

| Date | Phase | Decision | Reason |
| --- | --- | --- | --- |
| 2026-11-26 | — | Build kit created; stack and engine spec frozen | Align all phases |
| 2026-11-27 | 0 | `requires-python >=3.11` locally with system Python 3.11.9 (`uv sync --python ...`); Lambda remains Python 3.12 | Windows App Control blocked uv-downloaded CPython 3.12 DLLs in AppData |
| 2026-11-27 | 0 | Root `package.json` uses `concurrently` + `cross-env` and `python -m uv` | Portable parallel dev runner across Windows & Unix |
| 2026-11-27 | 10 | Prod MCP servers run in-process inside `ApiFunction` Lambda (`MCP_*_URL` blank) | Reliability and zero cold-start fan-out for hackathon MVP |
