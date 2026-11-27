# SafarSaathi — 3-Minute Demo Script

**Scenario:** Rainy morning in Bengaluru (demo clock `08:40 IST`). User has **DBMS class** at **10:00 AM** in **Koramangala**. Rain probability is 70%, cabs are surging at ₹320.

## Pre-stage checklist

1. Start in demo mode (`DEMO_MODE=true`).
2. Click **Reset demo** in Demo controls so the clock is `08:40 AM`.
3. Click once anywhere on the page to unlock browser audio playback.
4. Optional: press `Shift+D` to toggle Presenter mode (hides Demo controls card).

## Walkthrough

1. **Dashboard recommendation (0:00 – 0:45)**
   - Point out the `HeaderHero` weather eyebrow (`70% RAIN`), **DBMS class · 10:00 AM · Koramangala**.
   - Show the main `TripCard`: **Take the Metro · Leave at 9:05 AM · 38 min · ₹45**.
   - Click **Play** inside the explanation card to hear the voice explanation.
   - Expand **How we decided** to show the deterministic reason codes (`RAIN_SAFE`, `SURGE_AVOIDED`, `CHEAPEST`, `FASTEST`).

2. **Compare & Screenshot OCR (0:45 – 1:30)**
   - Navigate to **Compare**.
   - Show all 5 modes side by side: Metro highlighted as **Best**, Auto (`₹180`), Cab (`₹320`, `Surge`), Bus dimmed (`Walk over 15 min`), Bike taxi dimmed (`Hidden: raining`).
   - Mention **Add cab screenshot** for live Claude Vision OCR fare extraction.

3. **Rules reactivity (1:30 – 2:00)**
   - Open **Settings**, tap **Metro** under **Avoid modes**, click **Save changes**.
   - Return to **Dashboard** and show the recommendation automatically updates away from Metro.
   - Click **Reset demo** to restore the rainy morning Metro pick.

4. **Leave-now voice alert (2:00 – 2:30)**
   - Click **Fast-forward to 9:05 (leave time)**.
   - The **Time to leave** modal opens with voice playback.
   - Click **I'm leaving** -> trip transitions to `EN_ROUTE`.

5. **Running-late approval gate (2:30 – 3:00)**
   - Click **Fast-forward to 9:52 (stuck in rain)**.
   - The **Running late message** bottom sheet opens (`You're about 10 min late`).
   - Tap **Edit**, change one word in the apology draft, then tap **Approve & send**.
   - Toast confirms `"Message sent"` -> open **History** to show `message.sent` logged.
