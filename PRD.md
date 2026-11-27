# SafarSaathi — Product Requirements Document

**Version:** 1.0  ·  **Date:** 26 Nov 2026  ·  **Team:** 4 BIT, JSS Academy of Technical Education  ·  **Event:** wHACKiest 2026 (24-hour build)

| Role | Name | USN |
| --- | --- | --- |
| Lead | Niveditha HN | 1JS25IS075 |
| Member | Khushbu Kumari | 1JS25IS054 |
| Member | Pooja Shakar Nagarkatte | 1JS25IS081 |
| Member | Pavanashree N | 1JS25IS080 |

> **SafarSaathi** (*Safar* = journey, *Saathi* = companion) is an AI travel buddy. It reads your calendar and tells you **when to leave and how to go**. For example: *"It's raining. Leave at 9:05 and take the metro. 38 min, ₹45."*

> **Build kit note:** this PRD is the product view. For implementation, `context.md` is the source of truth. Where formulas differ (for example the metro leave-at rule and the demo numbers), follow `context.md`.

> **Diagrams:** all diagrams use **Mermaid**. They render on GitHub and GitLab, in Notion, in Obsidian, and in VS Code (with the *Markdown Preview Mermaid Support* extension).

---

## Table of contents

1. [Problem statement](#1-problem-statement)
2. [Solution overview](#2-solution-overview)
3. [Goals and success metrics](#3-goals-and-success-metrics)
4. [Users and personas](#4-users-and-personas)
5. [Scope](#5-scope)
6. [Functional requirements](#6-functional-requirements)
7. [Non-functional requirements](#7-non-functional-requirements)
8. [Tech stack](#8-tech-stack)
9. [System architecture — how everything connects](#9-system-architecture--how-everything-connects)
10. [UML diagrams](#10-uml-diagrams)
11. [Algorithms](#11-algorithms)
12. [MCP server and tool specifications](#12-mcp-server-and-tool-specifications)
13. [Backend API](#13-backend-api)
14. [Data model (DynamoDB)](#14-data-model-dynamodb)
15. [AI agent design](#15-ai-agent-design)
16. [UI / UX](#16-ui--ux)
17. [Security and privacy](#17-security-and-privacy)
18. [Deployment and DevOps](#18-deployment-and-devops)
19. [Testing strategy](#19-testing-strategy)
20. [24-hour build plan](#20-24-hour-build-plan)
21. [Business model](#21-business-model)
22. [Risks and mitigations](#22-risks-and-mitigations)
23. [Open questions](#23-open-questions)
24. [Glossary](#24-glossary)

---

## 1. Problem statement

Every morning, commuters ask: *"When do I leave? Cab or metro?"* To answer it, they open four or more apps, and each app solves only one piece.

| App | What it gives | What it misses |
| --- | --- | --- |
| Calendar | The class or meeting | When to leave |
| Google Maps | Live traffic and routes | Your plans |
| Weather app | "Rain" | "Take the metro" |
| Uber · Ola · Rapido | Its own price | Every other option |

**Who has this problem:** office-goers and students in big Indian cities.
**What happens:** they arrive late, or they pay surge prices.

**Evidence (cited in the team's pitch deck):**

| Fact | Source |
| --- | --- |
| 168 hours lost in rush-hour traffic by one Bengaluru commuter in 2025 | TomTom Traffic Index 2025 |
| ~45 min to travel 10 km in Bengaluru's evening rush | TomTom Traffic Index 2025 |
| Airport cab in the rain: ₹1,700, against the usual ₹1,000 | Deccan Herald, May 2025 |
| Bengaluru is the 2nd most congested city in the world | TomTom Traffic Index 2025 |

---

## 2. Solution overview

SafarSaathi joins up calendar, traffic, weather, transit and ride prices, and gives **one answer**.

1. **Reads your calendar:** "10 AM class, Koramangala"
2. **Checks live data:** traffic, rain, metro timings, cab prices
3. **Picks the best way:** deterministic code scores every option
4. **Tells you out loud:** "Leave at 9:05, take the metro" (ElevenLabs voice)
5. **Running late?** It drafts an apology message and sends it only after you say OK

**Core principle — "Code decides, AI explains."** A deterministic Python decision engine chooses the option. The LLM (Claude) only orchestrates tool calls and explains the result in plain language. It can never override the engine's choice.

**Unique selling points**

| # | USP | Why it's different |
| --- | --- | --- |
| 1 | Knows your schedule | Maps knows *where*; SafarSaathi also knows *when* you must be there |
| 2 | Everything in one card | Metro, bus, cab, auto and bike taxi compared side by side |
| 3 | Code decides, AI explains | The answer is reproducible and correct; no LLM hallucinated choices |
| 4 | Talks to you | Voice alerts with ElevenLabs |
| 5 | You stay in control | Advice only by default; Pro can auto-book under your ₹ limit, with rules |

---

## 3. Goals and success metrics

| Goal | Metric | Target |
| --- | --- | --- |
| Save commute time | Minutes saved per user per day | ≥ 10 min/day (≈ 40+ h/year) |
| Arrive on time | % of calendar events reached on time | Proposed: ≥ 90% for active users |
| Avoid surge spend | ₹ saved compared with the user's default mode | Baseline measured in week 1 |
| One answer, not four apps | % of located events that get a recommendation | 100% |
| Trust | Messages or bookings sent without approval | **0** (hard rule) |
| Speed | Time from request to recommendation card | Proposed: p95 ≤ 10 s |
| Hackathon demo | End-to-end live run: calendar → voice alert → late message | Works live on stage |

---

## 4. Users and personas

| Persona | Description | Key need | Pain today |
| --- | --- | --- | --- |
| **Ananya, student** (20) | Hostel resident with a 10 AM class in Koramangala | Be on time at the lowest cost | Guesses, takes a cab in rain, pays surge |
| **Rahul, office-goer** (27) | Works at a tech park; hybrid schedule | Choose between metro and cab reliably | Checks 4 apps every morning |
| **Meera, HR admin** (B2B, later) | Runs employee commute programmes | Teams arrive on time; commute reports | No visibility into commute problems |

**First users:** (1) our college and hostels → (2) tech-park offices → (3) rainy-day Instagram reels.

---

## 5. Scope

### 5.1 In scope — 24-hour MVP

- One city: **Bengaluru**
- Real Google Calendar, live traffic (Google Maps Routes API), weather (Open-Meteo)
- Metro timings from **GTFS** data
- Cab, auto and bike-taxi prices from **ride-app deep links and screenshots (OCR)**
- A single comparison card covering 5 modes
- "Leave now" alert with **ElevenLabs** voice
- Running-late apology message, sent through Gmail **only after approval**
- Deployment on AWS (Lambda + Amplify + DynamoDB)

### 5.2 Out of scope — MVP

- Auto-booking rides (Pro, post-MVP)
- Live trip sharing with family (Pro)
- Company dashboards and commute reports
- Cities other than Bengaluru (next: Pune, Mumbai, Delhi, Hyderabad)
- Official ride-app price APIs (not publicly available)
- Native iOS or Android apps (the responsive web app/PWA comes first)

---

## 6. Functional requirements

Priority key: **P0** = must have for the demo, **P1** = should have, **P2** = post-MVP.

| ID | Requirement | Priority | Acceptance criteria |
| --- | --- | --- | --- |
| FR-1 | Connect Google Calendar via OAuth (Google Calendar MCP) | P0 | User sees their next 5 events after consenting |
| FR-2 | Read the upcoming event's title, start time, location and organiser | P0 | An event with a location produces a trip; one without a location prompts the user once |
| FR-3 | Determine the origin from GPS or a saved home address | P0 | Falls back to home if GPS is denied |
| FR-4 | Geocode the event location into lat/lng | P0 | "Koramangala" resolves to coordinates |
| FR-5 | Get door-to-door ETAs per mode (drive, two-wheeler, transit, walk) | P0 | ETAs are returned within 5 s |
| FR-6 | Get the rain forecast for the trip window | P0 | Returns precipitation probability and mm/h for each hour |
| FR-7 | Find the next metro departures from GTFS | P0 | Returns the next 3 trains from the nearest station |
| FR-8 | Get cab, auto and bike prices from screenshots (OCR) or a fare table | P0 | Price shown with its source and timestamp |
| FR-9 | Build one `TravelOption` per mode: metro, bus, cab, auto, bike taxi | P0 | 5 options when all data is available |
| FR-10 | Score the options with the deterministic decision engine | P0 | Same inputs → same pick (unit tested) |
| FR-11 | Compute `leave_at` for the best option | P0 | `leave_at = start − door_to_door − buffer` |
| FR-12 | Agent explains the pick in at most 2 sentences | P0 | Explanation never names a different mode than the engine's pick |
| FR-13 | Show the comparison card with the best option highlighted | P0 | All options visible; tapping one shows its details |
| FR-14 | Send the "Leave now" alert (push + ElevenLabs voice) at `leave_at` | P0 | Fires within 60 s of `leave_at` |
| FR-15 | Re-score when rain or traffic changes before departure | P1 | Card updates if the best option or `leave_at` changes |
| FR-16 | Detect running late (projected arrival > start + grace) | P0 | Late state triggers within one polling cycle |
| FR-17 | Draft the apology message to the organiser with a new ETA | P0 | Draft shown in the app |
| FR-18 | Approval gate: send only on an explicit "Approve"; Edit and Cancel are supported | P0 | Nothing is sent without approval (tested) |
| FR-19 | Save user rules: budget cap, preferred and avoided modes, buffer, home | P1 | Rules change the scoring |
| FR-20 | Log every recommendation, alert and action | P1 | Log is visible in Settings → History |
| FR-21 | Ask by text or voice ("How do I get to Indiranagar now?") | P1 | Ad-hoc trip card is returned |
| FR-22 | Pro: auto-book under the ₹ limit | P2 | Booking only if price ≤ limit and the rule is enabled |
| FR-23 | Pro: share live trip with family | P2 | — |
| FR-24 | Companies: per-employee billing and reports | P2 | — |
| FR-25 | Add a new city by loading its GTFS and bus data | P2 | No code change; config only |

---

## 7. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Correctness | The decision engine is pure and deterministic, with 100% unit-test coverage on scoring |
| Safety | Human-in-the-loop for every outbound action (message, booking) |
| Privacy | Location is never sold; no ads; minimal OAuth scopes; location history deleted after 30 days (proposed) |
| Security | Secrets kept in AWS Secrets Manager or SSM; tokens encrypted at rest; HTTPS everywhere |
| Performance | Recommendation p95 ≤ 10 s; alert fires within 60 s of `leave_at` |
| Availability | Graceful degradation: if one data source fails, still recommend using the remaining sources and label what is missing |
| Scalability | Serverless (Lambda + DynamoDB on-demand); new city = data, not code |
| Cost | MVP runs on free tiers (AWS, Google Maps credit, Open-Meteo is free) |
| Portability | Responsive web app/PWA for phone and laptop |
| Accessibility | Voice output; large tap targets; WCAG AA contrast |
| Observability | Structured logs (CloudWatch); every tool call logged with latency |

---

## 8. Tech stack

| Layer | Technology | Why we chose it |
| --- | --- | --- |
| **Frontend** | React + Vite + Tailwind CSS (PWA) | Fast to build; works on phone and laptop |
| **AI brain** | Claude API (tool use / MCP client) | Very good at choosing and calling the right tool |
| **Custom MCP servers** | Python **FastMCP**: Route · Weather · Transit · Ride · Notify | Each external service wrapped as tools the AI can call |
| **Ready-made MCP** | Google Calendar MCP · ElevenLabs MCP | Already built, which saves hackathon time |
| **Traffic and routes** | Google Maps **Routes API** (+ Geocoding) | Live traffic ETAs for drive, two-wheeler, transit and walk |
| **Weather** | **Open-Meteo** API | Free, no key, hourly precipitation |
| **Metro timings** | Namma Metro **GTFS** static feed (stops, stop_times, trips, calendar) | Real timetables |
| **Ride prices** | Ride-app deep links + **OCR** on screenshots (Tesseract / Claude vision) | Ride apps have no public price APIs |
| **Voice** | **ElevenLabs** text-to-speech | Natural voice alerts |
| **Email** | Gmail API (via Notify MCP) | Sends the approved late message |
| **Backend** | Python 3.12 + **FastAPI** (+ Mangum adapter for Lambda) | Fast APIs; shares code with the MCP servers |
| **Decision engine** | Pure Python module (`engine/`) | Deterministic, testable |
| **Database** | **Amazon DynamoDB** | Serverless; stores rules, trips, logs |
| **Scheduler** | Amazon EventBridge Scheduler | Fires "leave now" and re-score jobs at exact times |
| **Compute** | **AWS Lambda** (API + MCP servers) | Pay per use; scales automatically |
| **Hosting** | **AWS Amplify** (frontend) | One-click CI/CD from GitHub |
| **Secrets** | AWS Secrets Manager / SSM Parameter Store | No keys in code |
| **Push** | Web Push (VAPID) | Alerts on phone without a native app |
| **Monitoring** | Amazon CloudWatch | Logs, metrics, alarms |
| **Tooling** | GitHub, pytest, Vitest, Ruff, Prettier | Quality with low effort |

---

## 9. System architecture — how everything connects

### 9.1 High-level flow

```mermaid
flowchart LR
    A[📅 Your calendar] --> B[📡 Live data<br/>traffic · rain · metro · cab]
    B --> C[🧮 Score options<br/>Python engine]
    C --> D[🤖 AI explains<br/>Claude]
    D --> E[🔊 Voice alert<br/>ElevenLabs]
    E --> F{Running late?}
    F -- yes --> G[✉️ Draft message]
    G --> H{You approve?}
    H -- yes --> I[Send via Gmail]
    H -- no --> J[Nothing sent]
    F -- no --> K[✅ Arrive on time]
```

### 9.2 Architecture diagram

```mermaid
flowchart TB
    U["👤 You<br/>React PWA (phone / laptop)"]

    subgraph AWS["☁️ AWS Cloud"]
        AMP["AWS Amplify<br/>hosts the frontend"]
        API["FastAPI on AWS Lambda<br/>/api/*"]
        EVB["EventBridge Scheduler<br/>leave-now & re-score jobs"]
        AG["SafarSaathi Agent<br/>Claude API (MCP client)"]
        ENG["Decision Engine<br/>Python scoring"]
        DB[("DynamoDB<br/>users · rules · trips · logs")]
        SEC["Secrets Manager"]

        subgraph MCP["MCP servers (FastMCP on Lambda)"]
            CAL["Calendar MCP*"]
            RTE["Route MCP"]
            WX["Weather MCP"]
            TRN["Transit MCP"]
            RID["Ride MCP"]
            NOT["Notify MCP<br/>(approval gate)"]
            VOX["ElevenLabs MCP*"]
        end
    end

    subgraph EXT["🌐 External services"]
        GC[Google Calendar]
        GM[Google Maps Routes]
        OM[Open-Meteo]
        GT[Metro GTFS feed]
        RA[Uber · Ola · Rapido<br/>links + screenshots]
        GML[Gmail]
        EL[ElevenLabs TTS]
    end

    U -- HTTPS --> AMP
    U -- HTTPS / Web Push --> API
    API --> AG
    EVB --> API
    AG --> ENG
    AG --> DB
    ENG --> DB
    API --> SEC
    AG -- tool calls --> MCP
    CAL --> GC
    RTE --> GM
    WX --> OM
    TRN --> GT
    RID --> RA
    NOT --> GML
    VOX --> EL
```

`*` = a ready-made MCP server. All the others we build with FastMCP.

### 9.3 How the pieces talk to each other

| From → To | Protocol | Payload | Notes |
| --- | --- | --- | --- |
| PWA → FastAPI | HTTPS REST (JSON), JWT | Requests, approvals | Cognito or Google sign-in JWT |
| FastAPI → PWA | Web Push (VAPID) + polling | Alert payload, card updates | Push wakes the app; audio URL included |
| EventBridge → FastAPI | Lambda invoke (scheduled) | `{trip_id, job: "leave_now" | "rescore"}` | One-off schedules per trip |
| FastAPI → Agent | In-process call | User request + context | Agent runs inside the API Lambda |
| Agent → Claude API | HTTPS (Anthropic Messages API, tool use) | Messages + tool schemas | Model chooses which MCP tools to call |
| Agent → MCP servers | MCP over Streamable HTTP | `tools/call` JSON-RPC | Each server is its own Lambda URL |
| Agent → Engine | Python function call | `options[], rules, weather` | **Not** an LLM tool: always runs |
| MCP → external APIs | HTTPS REST | Provider-specific | Keys from Secrets Manager |
| Engine / Agent → DynamoDB | AWS SDK (boto3) | Items | On-demand capacity |

---

## 10. UML diagrams

### 10.1 Use case diagram

```mermaid
flowchart LR
    C((👤 Commuter))
    A((👤 Company admin<br/>later))

    subgraph SYS["SafarSaathi"]
        UC1([Connect Google Calendar])
        UC2([See when to leave & how to go])
        UC3([Compare all travel options])
        UC4([Get leave-now voice alert])
        UC5([Approve running-late message])
        UC6([Set budget & travel rules])
        UC7([Ask by voice or chat])
        UC8([Auto-book ride — Pro, later])
        UC9([View commute reports — later])
    end

    GC[[Google Calendar]]
    GM[[Google Maps]]
    OM[[Open-Meteo]]
    GT[[Metro GTFS]]
    RA[[Uber · Ola · Rapido]]
    EL[[ElevenLabs]]
    GML[[Gmail]]

    C --- UC1 & UC2 & UC4 & UC5 & UC6 & UC7 & UC8
    A --- UC9
    UC2 -. include .-> UC3
    UC7 -. include .-> UC2
    UC1 --- GC
    UC3 --- GM & OM & GT & RA
    UC4 --- EL
    UC5 --- GML
    UC8 --- RA
```

### 10.2 Class diagram

```mermaid
classDiagram
    direction LR
    class User {
        +String userId
        +String name
        +String email
        +LatLng home
        +Plan plan
        +connectCalendar()
        +getUpcomingEvents() List~CalendarEvent~
    }
    class TravelRules {
        +int maxBudgetINR
        +List~Mode~ preferredModes
        +List~Mode~ avoidModes
        +int bufferMin
        +int maxWalkMin
        +int autoBookLimitINR
        +bool rainAvoidTwoWheeler
        +allows(TravelOption) bool
    }
    class CalendarEvent {
        +String eventId
        +String title
        +DateTime start
        +String location
        +LatLng dest
        +String organizerEmail
        +hasLocation() bool
    }
    class Trip {
        +String tripId
        +TripState state
        +DateTime leaveAt
        +DateTime projectedArrival
        +rescore()
        +markLeft()
        +markArrived()
    }
    class TravelOption {
        +Mode mode
        +int etaMin
        +int walkMin
        +int waitMin
        +int costINR
        +float reliability
        +String priceSource
        +float score
        +arrivesBy(DateTime) bool
    }
    class WeatherSnapshot {
        +float rainProb
        +float precipMmH
        +bool isRaining()
    }
    class DecisionEngine {
        +Weights weights
        +buildOptions(event, origin) List~TravelOption~
        +score(option, rules, weather) float
        +pick(options) Recommendation
        +computeLeaveAt(option, event, rules) DateTime
    }
    class Recommendation {
        +TravelOption chosen
        +List~TravelOption~ ranked
        +DateTime leaveAt
        +String explanation
        +String reasonCodes
    }
    class Alert {
        +String alertId
        +DateTime fireAt
        +Channel channel
        +AlertStatus status
        +fire()
        +cancel()
    }
    class LateMessage {
        +String recipient
        +String draftText
        +ApprovalStatus status
        +DateTime sentAt
        +approve()
        +edit(String)
        +cancel()
        +send()
    }
    class Mode {
        <<enumeration>>
        METRO
        BUS
        CAB
        AUTO
        BIKE_TAXI
    }

    User "1" *-- "1" TravelRules
    User "1" --> "*" CalendarEvent
    CalendarEvent "1" --> "0..1" Trip
    Trip "1" --> "1" Recommendation
    Recommendation "1" o-- "1..*" TravelOption
    Trip "1" --> "0..*" Alert
    Trip "1" --> "0..1" LateMessage
    DecisionEngine ..> TravelRules : reads
    DecisionEngine ..> WeatherSnapshot : reads
    DecisionEngine ..> Recommendation : creates
    TravelOption --> Mode
```

### 10.3 Sequence diagram — morning recommendation and leave-now alert

```mermaid
sequenceDiagram
    autonumber
    actor U as You (PWA)
    participant API as FastAPI (Lambda)
    participant AG as Agent (Claude)
    participant CAL as Calendar MCP
    participant RTE as Route MCP
    participant WX as Weather MCP
    participant TRN as Transit MCP
    participant RID as Ride MCP
    participant ENG as Decision Engine
    participant DB as DynamoDB
    participant EVB as EventBridge
    participant VOX as ElevenLabs MCP

    U->>API: GET /api/trips/next
    API->>AG: plan_next_trip(user)
    AG->>CAL: list_events(next 12h)
    CAL-->>AG: 10:00 class @ Koramangala
    par live data
        AG->>RTE: get_routes(origin, dest, modes)
        RTE-->>AG: ETAs per mode
    and
        AG->>WX: get_rain(lat, lng, window)
        WX-->>AG: 70% rain, 2.1 mm/h
    and
        AG->>TRN: next_departures(station)
        TRN-->>AG: 09:14, 09:20, 09:26
    and
        AG->>RID: get_prices(origin, dest)
        RID-->>AG: cab ₹320 (surge), auto ₹180
    end
    AG->>DB: get_rules(user)
    DB-->>AG: budget ₹250, buffer 5 min
    AG->>ENG: decide(options, rules, weather, event)
    ENG-->>AG: METRO, leave 09:05, reason codes
    AG->>AG: explain(result) — ≤ 2 sentences
    AG->>DB: put Trip + Recommendation
    AG->>EVB: schedule leave_now @ 09:05, rescore every 10 min
    API-->>U: comparison card + explanation
    Note over EVB,API: at 09:05
    EVB->>API: leave_now(trip_id)
    API->>VOX: speak("It's raining. Leave at 9:05, take the metro.")
    VOX-->>API: audio URL
    API-->>U: Web Push + voice alert
```

### 10.4 Sequence diagram — running late with approval gate

```mermaid
sequenceDiagram
    autonumber
    participant EVB as EventBridge
    participant API as FastAPI
    participant AG as Agent (Claude)
    participant RTE as Route MCP
    participant ENG as Decision Engine
    actor U as You (PWA)
    participant NOT as Notify MCP
    participant G as Gmail

    EVB->>API: rescore(trip_id)
    API->>RTE: live ETA from current position
    RTE-->>API: 24 min
    API->>ENG: is_late(now + 24 min, start, grace)
    ENG-->>API: LATE by 9 min
    API->>AG: draft_late_message(event, new ETA)
    AG-->>API: "Sorry, running ~10 min late due to rain…"
    API-->>U: Push: draft for approval
    alt Approve
        U->>API: POST /api/messages/{id}/approve
        API->>NOT: send_email(draft, approval_token)
        NOT->>NOT: verify approval_token
        NOT->>G: send
        G-->>NOT: 200 OK
        NOT-->>API: sent
    else Edit
        U->>API: PATCH /api/messages/{id}
        API-->>U: updated draft
    else Cancel
        U->>API: POST /api/messages/{id}/cancel
        API-->>U: nothing sent
    end
    API->>API: log outcome to DynamoDB
```

### 10.5 Activity diagram — end-to-end decision

```mermaid
flowchart TD
    S((●)) --> A[Read next calendar event]
    A --> B{Has location?}
    B -- no --> B1[Ask user once & remember] --> C
    B -- yes --> C[Geocode destination]
    C --> D[Get origin: GPS or home]
    D --> E[Fetch in parallel:<br/>routes · rain · metro · prices]
    E --> F{Any source failed?}
    F -- yes --> F1[Mark missing; use cached / fare table] --> G
    F -- no --> G[Build options:<br/>metro · bus · cab · auto · bike]
    G --> H[Apply hard filters:<br/>budget · avoided modes · rain rule · on-time]
    H --> I{Any option left?}
    I -- no --> I1[Relax budget filter,<br/>flag 'over budget'] --> J
    I -- yes --> J[Score options]
    J --> K[Pick lowest score; tie-break]
    K --> L[Compute leave_at]
    L --> M[Claude explains result]
    M --> N[Show card + schedule alert]
    N --> O{Conditions changed<br/>before leave_at?}
    O -- yes --> E
    O -- no --> P[Leave-now voice alert]
    P --> Q((◉))
```

### 10.6 Activity diagram — running-late message (swimlanes)

```mermaid
flowchart TB
    subgraph SYS["SafarSaathi"]
        a1[Re-check live ETA] --> d1{Projected arrival ><br/>start + grace?}
        d1 -- no --> a1
        d1 -- yes --> a2[Draft apology to organiser]
        a2 --> a3[Show draft for approval]
        s1[Send via Gmail — Notify MCP]
        l1[Log outcome in DynamoDB]
        s1 --> l1
    end
    subgraph YOU["You"]
        u1[Review draft] --> d2{Approve?}
        d2 -- edit --> u1
        u2[Nothing is sent]
    end
    a3 --> u1
    d2 -- approve --> s1
    d2 -- cancel --> u2 --> l1
```

### 10.7 State diagram — trip lifecycle

```mermaid
stateDiagram-v2
    [*] --> Planned : next event found
    Planned --> Planned : rain/traffic change / re-score
    Planned --> AlertScheduled : scored
    AlertScheduled --> AlertScheduled : re-score changes leave_at
    AlertScheduled --> Alerted : leave_at reached
    Alerted --> EnRoute : you leave
    Alerted --> RunningLate : not left & ETA past start
    EnRoute --> RunningLate : ETA past start + grace
    RunningLate --> AwaitingApproval : draft apology
    AwaitingApproval --> EnRoute : sent / cancelled
    EnRoute --> Arrived : reached destination
    Planned --> Cancelled : event deleted
    Arrived --> [*]
    Cancelled --> [*]
```

### 10.8 State diagram — late message approval

```mermaid
stateDiagram-v2
    [*] --> Drafted
    Drafted --> PendingApproval : shown to user
    PendingApproval --> Drafted : edit
    PendingApproval --> Approved : approve
    PendingApproval --> Cancelled : cancel
    PendingApproval --> Expired : event started + 30 min
    Approved --> Sent : Gmail 200 OK
    Approved --> Failed : Gmail error
    Failed --> Approved : retry
    Sent --> [*]
    Cancelled --> [*]
    Expired --> [*]
```

### 10.9 Component diagram

```mermaid
flowchart LR
    subgraph FE["Frontend (React PWA)"]
        UI[Trip card UI]
        SET[Settings & rules]
        APR[Approval sheet]
        SW[Service worker<br/>Web Push + audio]
    end
    subgraph BE["Backend (FastAPI)"]
        R1[/trips router/]
        R2[/messages router/]
        R3[/rules router/]
        R4[/jobs router/]
        AGT[Agent orchestrator]
        ENGM[engine/ — scoring, leave_at, late]
        REPO[repository — DynamoDB]
    end
    subgraph TOOLS["MCP servers"]
        M1[route_server.py]
        M2[weather_server.py]
        M3[transit_server.py]
        M4[ride_server.py]
        M5[notify_server.py]
    end
    UI --> R1
    SET --> R3
    APR --> R2
    R1 --> AGT
    R4 --> AGT
    R2 --> M5
    AGT --> ENGM
    AGT --> TOOLS
    AGT --> REPO
    ENGM --> REPO
```

### 10.10 Deployment diagram

```mermaid
flowchart TB
    subgraph Client["📱 User device"]
        BR[Browser / installed PWA]
    end
    subgraph AWS["AWS ap-south-1 (Mumbai)"]
        AMPL[Amplify Hosting + CloudFront]
        APIGW[Lambda Function URL / API Gateway]
        L1[λ safarsaathi-api<br/>FastAPI + Agent + Engine]
        L2[λ mcp-route]
        L3[λ mcp-weather]
        L4[λ mcp-transit<br/>+ GTFS in /opt layer]
        L5[λ mcp-ride<br/>+ OCR]
        L6[λ mcp-notify]
        EB[EventBridge Scheduler]
        DDB[(DynamoDB tables)]
        S3[(S3: GTFS zip,<br/>screenshots, audio)]
        SM[Secrets Manager]
        CW[CloudWatch Logs]
    end
    BR --> AMPL
    BR --> APIGW --> L1
    EB --> L1
    L1 --> L2 & L3 & L4 & L5 & L6
    L1 --> DDB
    L1 --> SM
    L4 --> S3
    L5 --> S3
    L1 --> CW
```

### 10.11 Entity-relationship diagram (DynamoDB entities)

```mermaid
erDiagram
    USER ||--|| RULES : has
    USER ||--o{ TRIP : plans
    TRIP ||--|{ OPTION : compares
    TRIP ||--o{ ALERT : raises
    TRIP ||--o| LATE_MESSAGE : may_have
    USER ||--o{ ACTION_LOG : records

    USER {
        string userId PK
        string email
        string homeLatLng
        string plan
    }
    RULES {
        string userId PK
        int maxBudgetINR
        list preferredModes
        list avoidModes
        int bufferMin
    }
    TRIP {
        string tripId PK
        string userId
        string eventId
        string state
        string leaveAt
        string chosenMode
    }
    OPTION {
        string tripId PK
        string mode SK
        int etaMin
        int costINR
        float score
    }
    ALERT {
        string alertId PK
        string tripId
        string fireAt
        string status
    }
    LATE_MESSAGE {
        string msgId PK
        string tripId
        string status
        string draftText
    }
    ACTION_LOG {
        string userId PK
        string ts SK
        string action
        string detail
    }
```

---

## 11. Algorithms

All algorithms live in the pure-Python `engine/` package. They have no network calls, which makes them deterministic and fully unit-testable.

### 11.1 Option building — door-to-door time per mode

For each mode `m`:

```
door_to_door(m) = access_walk(m) + wait(m) + in_vehicle(m) + egress_walk(m)
```

| Mode | access_walk | wait | in_vehicle | egress_walk | Data source |
| --- | --- | --- | --- | --- | --- |
| Metro | walk to nearest station | next GTFS departure − arrival at platform | GTFS stop_times (origin → dest station, + transfer) | walk station → destination | Routes API (walk) + GTFS |
| Bus | walk to stop | headway/2 (or GTFS if available) | Routes API transit ETA | walk to destination | Routes API (transit) |
| Cab | 0 | pickup ETA (from screenshot, else default 6 min) | Routes API DRIVE with live traffic | 0 | Routes API + OCR |
| Auto | 0 | pickup ETA (default 5 min) | DRIVE ETA × 1.05 | 0 | Routes API |
| Bike taxi | 0 | pickup ETA (default 4 min) | TWO_WHEELER ETA | 0 | Routes API |

The default pickup times and multipliers are tunable config values. They are not measured facts.

**Metro: next-train lookup (GTFS)**

```python
def next_departure(stop_times, station_id, after: datetime, service_ids: set[str]):
    """Binary search on departures sorted by time for today's active services."""
    deps = stop_times.departures(station_id, service_ids)   # sorted list[time]
    i = bisect.bisect_left(deps, after.time())
    return deps[i] if i < len(deps) else None               # None → no more trains
```

`service_ids` comes from `calendar.txt` and `calendar_dates.txt` for today's weekday and date.

### 11.2 Price estimation

1. **Screenshot OCR (preferred):** the user shares a screenshot of the Uber/Ola/Rapido quote. OCR runs and prices are extracted with `₹\s?(\d{2,5})`, then matched to the product label (Auto, Bike, Mini, Sedan). The price is stored with its timestamp, and it **expires after 15 min**.
2. **Fare table fallback:** `base + per_km × max(0, km − base_km) + per_min × min`, multiplied by `surge_estimate(rain, hour)`. The table is a config file per city. It must be filled in from current official or published rates before the demo.
3. **Metro fare:** from GTFS `fare_attributes` and `fare_rules` if the feed has them, else a distance-slab table.
4. **Bus fare:** a slab table by distance.

Every price carries `priceSource ∈ {ocr, table, gtfs}`. This lets the UI show where the number came from.

### 11.3 Hard filters (applied before scoring)

An option is **removed** if any of these is true:

- `mode ∈ rules.avoidModes`
- `costINR > rules.maxBudgetINR`. *Relaxed* if no option survives; the result is then flagged "over budget".
- Rain rule: `weather.isRaining() and rules.rainAvoidTwoWheeler and mode == BIKE_TAXI`
- `walkMin > rules.maxWalkMin`
- **On-time filter:** if at least one option arrives by `start − buffer` when leaving *now*, drop the options that cannot.

### 11.4 Scoring function (lower is better)

Each surviving option gets a weighted score built from normalised components:

```
score(o) = w_t · T(o) + w_c · C(o) + w_r · R(o) + w_w · W(o) + w_p · P(o)
```

| Term | Formula | Meaning |
| --- | --- | --- |
| `T(o)` | `(eta_o − eta_min) / (eta_max − eta_min)` | Time, normalised 0–1 across options |
| `C(o)` | `(cost_o − cost_min) / (cost_max − cost_min)` | Cost, normalised 0–1 |
| `R(o)` | `1 − reliability(mode, hour, rain)` | Risk of delay (traffic variance) |
| `W(o)` | `rain_exposure(mode) × rain_intensity` | Getting wet or uncomfortable |
| `P(o)` | `0` if mode ∈ preferred, else `0.2` | User preference nudge |

**Default weights (proposed, tunable per user):** `w_t = 0.40, w_c = 0.30, w_r = 0.15, w_w = 0.10, w_p = 0.05` (they sum to 1).

**Reliability table (initial heuristic; it should be calibrated from logs):**

| Mode | Off-peak | Peak (8–11, 17–21) | Peak + rain |
| --- | --- | --- | --- |
| Metro | 0.95 | 0.95 | 0.93 |
| Bus | 0.75 | 0.60 | 0.50 |
| Cab | 0.85 | 0.65 | 0.50 |
| Auto | 0.85 | 0.70 | 0.55 |
| Bike taxi | 0.90 | 0.80 | 0.60 |

**Rain exposure:** metro 0.2 (walking legs), bus 0.4, cab 0.0, auto 0.3, bike taxi 1.0.
**Rain intensity:** `min(1, precipMmH / 5)`, set to 0 when `rainProb < 0.4`.

**Tie-break** (when scores are within 0.02): (1) earlier arrival, (2) lower cost, (3) higher reliability, (4) fixed mode order METRO > BUS > AUTO > BIKE_TAXI > CAB. This keeps the output deterministic.

**Reason codes** (handed to the LLM so it only explains facts): `FASTEST`, `CHEAPEST`, `RAIN_SAFE`, `SURGE_AVOIDED`, `MOST_RELIABLE`, `OVER_BUDGET`, `PREFERRED_MODE`.

```python
def score(o: TravelOption, ctx: Ctx, w: Weights) -> float:
    T = norm(o.eta_min, ctx.eta_lo, ctx.eta_hi)
    C = norm(o.cost_inr, ctx.cost_lo, ctx.cost_hi)
    R = 1 - RELIABILITY[o.mode][ctx.period(o)]
    W = RAIN_EXPOSURE[o.mode] * ctx.rain_intensity
    P = 0 if o.mode in ctx.rules.preferred_modes else 0.2
    return round(w.t*T + w.c*C + w.r*R + w.w*W + w.p*P, 4)

def norm(x, lo, hi):
    return 0.0 if hi == lo else (x - lo) / (hi - lo)
```

**Worked example (10:00 class, Koramangala, raining):**

| Option | ETA | Cost | T | C | R | W | P | **Score** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Metro | 38 min | ₹45 | 0.00 | 0.00 | 0.07 | 0.08 | 0 | **0.019** ✅ |
| Auto | 47 min | ₹180 | 0.64 | 0.49 | 0.45 | 0.12 | 0.2 | 0.494 |
| Cab | 52 min | ₹320 | 1.00 | 1.00 | 0.50 | 0.00 | 0.2 | 0.785 |

The bike taxi (35 min, ₹110) is removed by the rain hard filter before scoring, so it doesn't affect normalisation. The table assumes these illustrative inputs: rain intensity 0.4, peak hour, metro preferred.

### 11.5 Leave-at time

```
leave_at = event.start − door_to_door(best) − rules.bufferMin
```

For metro, `leave_at` is **snapped to the train**: work backwards from the chosen departure. Then `leave_at = departure − access_walk − platform_margin (2 min)`.
Alerts: a "get ready" notice at `leave_at − 10 min` (optional) and **"Leave now"** at `leave_at`.

### 11.6 Re-scoring schedule

- From `T − 60 min` until `leave_at`: re-score every **10 min**, and immediately on a rain-forecast change of ≥ 20 pp.
- If the best mode changes, or `leave_at` moves by ≥ 3 min: update the card and reschedule the alert. A push is sent only if the change is ≥ 5 min, so users aren't spammed.
- While en route: check ETA every **5 min**.

### 11.7 Late detection

```
projected_arrival = now + live_eta_remaining
late = projected_arrival > event.start + grace          # grace = 2 min
minutes_late = ceil((projected_arrival − event.start) / 1 min)
```

A late trip triggers **one** draft per event. A new draft is created only if `minutes_late` grows by ≥ 10.

### 11.8 Late message drafting (LLM, constrained)

The input to Claude is only `{organizer_name, event_title, minutes_late (rounded up to 5), reason_code}`. The output is ≤ 40 words, polite, with no made-up excuses. The template is the fallback if the LLM fails:

> "Hi {name}, I'm running about {m} minutes late for {title} due to {heavy rain / traffic}. Sorry for the delay — on my way."

### 11.9 Approval token (safety)

When the user taps **Approve**, the API issues a one-time token: `HMAC(secret, msg_id | user_id | draft_hash | expiry)`. Notify MCP **refuses** to send without a valid, unexpired, unused token whose `draft_hash` matches the text. This makes it impossible for the LLM to send on its own.

### 11.10 Complexity

| Step | Complexity |
| --- | --- |
| GTFS next departure | O(log n) per station (binary search) |
| Option building | O(m), with m = 5 modes |
| Scoring and ranking | O(m log m) |
| Overall per request | Dominated by network I/O (parallel calls, ~2–5 s) |

---

## 12. MCP server and tool specifications

Each server is a FastMCP app deployed as its own Lambda, using the Streamable HTTP transport.

| Server | Tool | Input | Output |
| --- | --- | --- | --- |
| **Calendar MCP** (ready-made) | `list_events` | `time_min, time_max` | `[{id, title, start, location, organizer}]` |
| **Route MCP** | `geocode` | `query` | `{lat, lng, formatted}` |
| | `get_routes` | `origin, dest, modes[], depart_at` | `[{mode, eta_min, distance_km, walk_min, polyline}]` |
| **Weather MCP** | `get_rain` | `lat, lng, start, end` | `{rain_prob, precip_mm_h, hourly[]}` |
| **Transit MCP** | `nearest_station` | `lat, lng` | `{station_id, name, walk_min}` |
| | `next_departures` | `from_station, to_station, after, n=3` | `[{depart, arrive, line, transfers}]` |
| | `metro_fare` | `from_station, to_station` | `{fare_inr}` |
| **Ride MCP** | `deep_links` | `origin, dest` | `{uber, ola, rapido}` URLs |
| | `prices_from_screenshot` | `image_s3_key` | `[{app, product, price_inr, eta_min, ts}]` |
| | `estimate_fare` | `mode, km, min, rain` | `{price_inr, source: "table"}` |
| **Notify MCP** | `draft_email` | `to, subject, body` | `{draft_id}` |
| | `send_email` | `draft_id, approval_token` | `{status}`; **rejects without a valid token** |
| **ElevenLabs MCP** (ready-made) | `text_to_speech` | `text, voice_id` | `{audio_url}` |

**Example: Weather MCP (FastMCP)**

```python
from fastmcp import FastMCP
import httpx

mcp = FastMCP("weather")

@mcp.tool()
async def get_rain(lat: float, lng: float, start: str, end: str) -> dict:
    """Hourly rain probability and precipitation for a trip window (Open-Meteo)."""
    url = "https://api.open-meteo.com/v1/forecast"
    params = {"latitude": lat, "longitude": lng,
              "hourly": "precipitation_probability,precipitation",
              "timezone": "Asia/Kolkata", "start_hour": start, "end_hour": end}
    async with httpx.AsyncClient(timeout=5) as c:
        h = (await c.get(url, params=params)).json()["hourly"]
    return {"rain_prob": max(h["precipitation_probability"]) / 100,
            "precip_mm_h": max(h["precipitation"]),
            "hourly": list(zip(h["time"], h["precipitation_probability"], h["precipitation"]))}

if __name__ == "__main__":
    mcp.run(transport="http")
```

---

## 13. Backend API

Base URL: `/api`. Auth: Bearer JWT.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/auth/google` | Exchange Google OAuth code; store refresh token in Secrets Manager |
| `GET` | `/trips/next` | Plan (or return) the next trip card |
| `POST` | `/trips/ask` | Ad-hoc query `{text}` or `{audio}` → trip card |
| `GET` | `/trips/{id}` | Trip details with ranked options |
| `POST` | `/trips/{id}/left` | User has left → `EnRoute` |
| `POST` | `/trips/{id}/arrived` | → `Arrived` |
| `POST` | `/rides/screenshot` | Upload screenshot → presigned S3 URL → OCR prices |
| `GET` / `PUT` | `/rules` | Read and update travel rules |
| `GET` | `/messages/{id}` | Late-message draft |
| `PATCH` | `/messages/{id}` | Edit draft text |
| `POST` | `/messages/{id}/approve` | Issue approval token → send |
| `POST` | `/messages/{id}/cancel` | Cancel |
| `GET` | `/history` | Action log |
| `POST` | `/jobs/run` | *Internal* (EventBridge): `leave_now` or `rescore` |
| `POST` | `/push/subscribe` | Save Web Push subscription |

**Sample response: `GET /trips/next`**

```json
{
  "tripId": "t_8f2c",
  "event": {"title": "DBMS class", "start": "2026-11-27T10:00:00+05:30", "location": "Koramangala"},
  "best": {"mode": "METRO", "etaMin": 38, "costINR": 45, "leaveAt": "2026-11-27T09:05:00+05:30"},
  "explanation": "It's raining and cabs are surging. Leave at 9:05 and take the metro — 38 min, ₹45.",
  "reasonCodes": ["RAIN_SAFE", "SURGE_AVOIDED", "CHEAPEST"],
  "options": [
    {"mode": "METRO", "etaMin": 38, "costINR": 45, "score": 0.019, "priceSource": "gtfs"},
    {"mode": "AUTO", "etaMin": 47, "costINR": 180, "score": 0.494, "priceSource": "ocr"},
    {"mode": "CAB", "etaMin": 52, "costINR": 320, "score": 0.785, "priceSource": "ocr"}
  ],
  "missing": []
}
```

---

## 14. Data model (DynamoDB)

The model uses a single-table design: table `safarsaathi`, on-demand capacity.

| Entity | PK | SK | Key attributes | TTL |
| --- | --- | --- | --- | --- |
| User | `USER#<id>` | `PROFILE` | email, name, home, plan, pushSub | — |
| Rules | `USER#<id>` | `RULES` | maxBudgetINR, preferred, avoid, bufferMin, maxWalkMin | — |
| Trip | `USER#<id>` | `TRIP#<start>#<tripId>` | eventId, state, leaveAt, chosenMode, options[] | 30 days |
| Alert | `TRIP#<tripId>` | `ALERT#<fireAt>` | channel, status, scheduleArn | 30 days |
| LateMessage | `TRIP#<tripId>` | `MSG#<msgId>` | to, draftText, status, tokenUsed, sentAt | 30 days |
| Price cache | `PRICE#<geohash6>#<dest6>` | `<app>#<product>` | priceINR, ts | 15 min |
| ActionLog | `USER#<id>` | `LOG#<ts>` | action, detail, toolLatencyMs | 90 days |

**GSI1:** `tripId` → trip item (used by EventBridge jobs).

---

## 15. AI agent design

**Agent loop (inside the API Lambda):**

1. Build context: user profile, rules, current time (IST), and the request.
2. Call the Claude Messages API with the MCP tools attached. Claude chooses the data tools to call; independent tools run in parallel.
3. Once data has arrived, the **orchestrator (code, not the LLM)** calls `engine.decide(...)`.
4. The engine result (best option, ranked list, reason codes) goes back to Claude with the instruction: *explain this; do not change it*.
5. Validate the output: if the explanation mentions a mode other than `best.mode`, or a number not in the result, fall back to the template text.

**System prompt (abridged):**

```
You are SafarSaathi, a friendly Bengaluru travel buddy.
- Use tools to fetch calendar, routes, weather, transit and ride prices.
- NEVER choose the travel option yourself. The decision engine's result is final.
- Explain the engine's pick in at most 2 short sentences, using only numbers it gives you.
- Never send messages or book rides. Only Notify MCP can send, and only with a user approval token.
- If data is missing, say what is missing in one short clause.
```

**Guardrails**

| Risk | Guardrail |
| --- | --- |
| LLM picks a different option | Engine runs in code; explanation validated against the result |
| LLM sends a message | Notify MCP requires an HMAC approval token |
| Prompt injection via calendar text | Event fields are passed as data, quoted; tools are allow-listed per step |
| Runaway tool loops | Max 8 tool calls per request; 20 s timeout |
| Cost | Use a small fast model for explanations; cache identical requests for 5 min |

---

## 16. UI / UX

**Screens**

1. **Onboarding:** Google sign-in → calendar consent → home address → budget and preferred modes.
2. **Home — Trip card:** event at the top, a big **"Leave at 9:05 · Metro"**, a one-line explanation, and a 🔊 play button.
3. **Compare sheet:** all 5 modes with ETA, ₹, walk minutes and the price source; the best one highlighted.
4. **Leave-now alert:** full-screen notice with voice playback and a "I've left" button.
5. **Running-late sheet:** the draft message with **Approve / Edit / Cancel**.
6. **Settings:** rules, voice on/off, history.

**Card wireframe**

```
┌───────────────────────────────────────┐
│  10:00  DBMS class · Koramangala      │
│                                       │
│   🚇  LEAVE AT 9:05 · METRO           │
│   38 min · ₹45                        │
│   "It's raining and cabs are surging."│
│   🔊 Play                             │
│───────────────────────────────────────│
│  🛺 Auto   47 min  ₹180  (screenshot) │
│  🚕 Cab    52 min  ₹320  surge        │
│  🚌 Bus    55 min  ₹30                │
│  🏍 Bike   —  hidden: raining         │
└───────────────────────────────────────┘
```

---

## 17. Security and privacy

- **Promise:** we never sell location data and never show ads.
- OAuth scopes: `calendar.readonly` and `gmail.send` only.
- Refresh tokens are kept in Secrets Manager or KMS-encrypted DynamoDB attributes; never sent to the client.
- Location is stored only as trip origin and destination, and auto-deleted by TTL after 30 days.
- Screenshots: stored in S3 with a 24 h lifecycle rule, then deleted.
- All traffic over HTTPS; Lambda IAM roles follow least privilege.
- The approval token guarantees that no outbound message is sent without consent.
- The user can export or delete all their data from Settings (DPDP Act 2023 alignment).

---

## 18. Deployment and DevOps

| Item | Choice |
| --- | --- |
| Region | `ap-south-1` (Mumbai), the lowest latency for Bengaluru |
| IaC | AWS SAM (or Serverless Framework) template for Lambdas, DynamoDB and EventBridge |
| Frontend CI/CD | Amplify connected to the GitHub `main` branch |
| Backend CI/CD | GitHub Actions: lint → test → `sam deploy` |
| Config | `.env` locally; SSM / Secrets Manager in the cloud |
| GTFS updates | Weekly job downloads the feed into S3 and rebuilds the index |
| Monitoring | CloudWatch dashboard: p95 latency, tool errors, alert delay |

**Repository layout**

```
safarsaathi/
├── frontend/              # React + Vite + Tailwind PWA
├── backend/
│   ├── app/               # FastAPI routers, agent orchestrator
│   ├── engine/            # scoring.py, leave_at.py, late.py, filters.py
│   ├── repo/              # DynamoDB access
│   └── tests/
├── mcp_servers/
│   ├── route_server.py
│   ├── weather_server.py
│   ├── transit_server.py
│   ├── ride_server.py
│   └── notify_server.py
├── data/gtfs/             # Namma Metro GTFS (zip)
└── infra/template.yaml    # AWS SAM
```

---

## 19. Testing strategy

| Level | What | Tool |
| --- | --- | --- |
| Unit | Scoring, filters, tie-breaks, leave_at, late detection, GTFS lookup | pytest (+ hypothesis for property tests) |
| Contract | Each MCP tool's input/output schema | pytest + recorded API fixtures |
| Integration | Agent + mocked MCP servers → expected card | pytest |
| Safety | Notify refuses without a token, with a reused token, or with a changed draft | pytest |
| Frontend | Card, approval sheet | Vitest + React Testing Library |
| E2E demo | Real calendar event → card → voice → late message | Manual script, rehearsed twice |

**Key test cases**

- Rain plus a surging cab → metro is chosen (the worked example).
- Every option over budget → the cheapest is returned and flagged `OVER_BUDGET`.
- No trains left tonight → metro option is removed.
- Event without a location → the user is prompted and no crash happens.
- Same input twice → identical output (determinism).

---

## 20. 24-hour build plan

```mermaid
gantt
    title SafarSaathi — 24-hour hackathon plan
    dateFormat HH:mm
    axisFormat %H:%M
    section Setup
    Repo, AWS, keys, GTFS download        :s1, 00:00, 2h
    section Data (MCP)
    Calendar MCP + Route MCP               :d1, after s1, 3h
    Weather + Transit MCP                  :d2, after s1, 4h
    Ride MCP + OCR                         :d3, after d2, 3h
    section Brain
    Decision engine + tests                :b1, after s1, 5h
    Agent orchestration (Claude)           :b2, after d1, 4h
    section App
    React card + compare sheet             :a1, after s1, 6h
    Voice alert + approval sheet           :a2, after a1, 4h
    section Ship
    Notify MCP + approval token            :n1, after b2, 2h
    Deploy Lambda + Amplify                :p1, 16:00, 3h
    Demo rehearsal + slides                :p2, 19:00, 5h
```

**Suggested owners:** backend + engine · MCP servers · React app · demo + deck. The team should assign these names.

**Demo script (3 min):**
1. Show a 10 AM class in Google Calendar.
2. Open SafarSaathi → card says "Leave at 9:05 · Metro"; play the voice.
3. Upload a cab screenshot showing surge → the card explains the surge was avoided.
4. Simulate running late → draft appears → tap Approve → email arrives live.

---

## 21. Business model

| Plan | Price | Features |
| --- | --- | --- |
| **Free** | ₹0 | Leave-now alerts, compare all options |
| **Pro** | ₹49 / month | Auto-book under your ₹ limit, voice, share trip with family |
| **Companies** | Per employee | Teams reach the office on time; commute reports |

- **Customers:** daily commuters (office-goers and students). Start in Bengaluru, then Pune, Mumbai, Delhi, Hyderabad.
- **Costs:** Google Maps calls, AI calls, AWS.
- **Partners:** ride apps, metro and bus operators, company HR teams.
- **Growth:** add a new city's metro and bus data.

**Impact:** saving 10 min/day ≈ **40+ hours per person per year**. It also means less money wasted on surge, and more metro trips, which means less traffic and pollution.

---

## 22. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Ride apps don't share prices | High | Cab/auto costs missing | Screenshot OCR + fare table + deep links |
| OCR misreads a price | Medium | Wrong pick | Show the source; confidence threshold; user can correct |
| GTFS feed outdated or unavailable | Medium | Wrong metro times | Bundle the last good feed; show "timetable as of" |
| Bus data (BMTC) not in GTFS | High | Weak bus ETAs | Use the Routes API transit mode |
| Maps API quota / billing | Low | No ETAs | Cache by geohash; free-credit budget alarms |
| LLM latency or outage | Medium | Slow card | Engine + template explanation work without the LLM |
| LLM contradicts the engine | Low | Trust loss | Output validation + template fallback |
| Accidental message send | Low | Social harm | HMAC approval token; audit log |
| Calendar event lacks a location | Medium | No trip | One-time prompt; remember aliases ("college") |
| Web Push unreliable on iOS | Medium | Missed alert | Ask to install the PWA; email/SMS fallback later |

---

## 23. Open questions

- [ ] Team ID and track number for the submission
- [ ] Final owner per workstream (backend, MCP, app, demo)
- [ ] Scoring weights: fixed defaults, or learned from each user's choices over time?
- [ ] Is a Namma Metro GTFS feed publicly available and current? If not, which source should be used?
- [ ] Current official auto and taxi fare rates for the fare table
- [ ] Should "Leave now" also trigger a phone call or SMS for heavy sleepers? (Pro)
- [ ] Is ₹49/month the right Pro price? Validate with 20 student and office-goer interviews

---

## 24. Glossary

| Term | Meaning |
| --- | --- |
| **MCP** | Model Context Protocol: a standard way for an AI model to call external tools and data |
| **FastMCP** | Python framework for building MCP servers quickly |
| **GTFS** | General Transit Feed Specification: the standard format for transit timetables |
| **ETA** | Estimated time of arrival / travel time |
| **Door-to-door** | Total time including walking, waiting and riding |
| **Surge** | Ride-app price multiplier during high demand |
| **PWA** | Progressive Web App: a website that installs like an app and can receive push notifications |
| **Approval token** | One-time signed proof that the user approved a specific message |
| **Reason codes** | Short machine labels explaining why the engine picked an option |

---

*Prepared from the SafarSaathi pitch deck and demo video, Team 4 BIT, wHACKiest 2026.*
