# AgentValley Chatbot — Architecture & Build Notes

A floating chat widget for the AgentValley website. Visitors talk to **Nova**, a Gemini-powered assistant that answers questions strictly about AgentValley, captures leads, and books strategy calls via Cal.com — all from inside a single React widget.

---

## Tech stack

| Layer | Choice | Notes |
|---|---|---|
| **Frontend** | React 18 + Vite 5 | Single-page widget. Inline styles only (no CSS framework, no UI kit). |
| **Booking embed** | `@calcom/embed-react` | Cal.com inline calendar dropped into a chat card. |
| **Backend** | Node.js (ES modules) + Express 4 | Single `server.js` file. No build step. |
| **LLM** | Google Gemini (`gemini-2.5-flash`) | Called directly via `generativelanguage.googleapis.com/v1beta`. Thinking budget disabled to keep responses inside the 120-token cap. |
| **Lead storage** | Supabase (Postgres) | Conversations upserted by `session_id` onto each lead row. A local-file fallback (`backend/leads.json`) auto-creates if Supabase env vars are missing. |
| **Sessions** | Browser `localStorage` | Random session ID minted on first visit, reset after 30 min of inactivity. |
| **Rate limiting** | In-memory `Map` (per-session, per-process) | 60 messages / 24h per session. Resets on server restart. |

---

## File structure

```
agentvalley-chatbot/
├── backend/
│   ├── server.js              # Single-file Express API (all routes, LLM call, lead save)
│   ├── knowledge.json         # Static company facts injected into the system prompt
│   ├── .env                   # GEMINI_API_KEY, SUPABASE_*, FRONTEND_URL, PORT (local dev only)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── main.jsx           # React entry — mounts <ChatWidget />
│   │   └── components/
│   │       └── ChatWidget.jsx # ~750-line widget: state, fetch, lead form, booking card, styles
│   ├── public/logo.png
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
└── ARCHITECTURE.md            # This file
```

---

## Runtime architecture

```
   ┌───────────────────────┐                ┌──────────────────────┐
   │  Host website (HTML)  │  iframe embed  │  Vite/React widget   │
   │  one <script> tag     │ ─────────────► │  ChatWidget.jsx      │
   └───────────────────────┘                └──────────┬───────────┘
                                                       │ fetch
                                                       ▼
                                            ┌──────────────────────┐
                                            │  Express API         │
                                            │  /api/chat           │
                                            │  /api/leads          │
                                            │  /api/config         │
                                            │  /health             │
                                            └──┬─────────┬─────────┘
                                               │         │
                              Gemini ◄─────────┘         └──────► Supabase / leads.json
```

---

## What the backend does

`backend/server.js` is intentionally a single file. The interesting pieces:

### 1. Knowledge-grounded system prompt
On startup the server reads `knowledge.json` and stitches it into a single `SYSTEM_PROMPT` string. The prompt locks the bot down with seven hard rules — name (Nova), brevity (≤ 45 words), greeting handler, booking handler, founder bio, "no knowledge" fallback, off-topic refusal. The model never sees raw user history without these rails.

### 2. Greeting / closer interception
`isPureGreeting()` does an exact-match lowercase comparison against a list of `"hi"`, `"hey"`, `"thanks"`, `"ok"` etc. Matching messages skip the LLM entirely and return a canned line — saves quota and guarantees consistency.

### 3. Gemini call
Sends `systemInstruction` + `contents` (converted from OpenAI-style `{role, content}` to Gemini's `{role: 'user'|'model', parts: [{text}]}`) to `generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`. `maxOutputTokens: 120`, `temperature: 0.4`, `thinkingConfig: { thinkingBudget: 0 }` so the 2.5-flash model spends its whole budget on visible text.

### 4. Reply sanitization
`stripUnpromptedGreeting()` removes any greeting the model bolted onto a substantive reply (e.g. `"Hey! AgentValley offers…"` → `"AgentValley offers…"`), looping until stable.

### 5. Lead handling
`POST /api/leads` writes to Supabase via `@supabase/supabase-js` with `upsert({ onConflict: 'session_id' })` so the same visitor's record is updated, not duplicated. If Supabase isn't configured, `saveLeadLocally()` reads/writes `leads.json` with the same upsert semantics.

### 6. CORS allow-list
`FRONTEND_URL` env var holds a comma-separated list of allowed origins. Localhost is always allowed for dev. Missing/empty list → permissive mode (so a fresh clone "just works").

---

## What the frontend does

`ChatWidget.jsx` is one file that handles:

| Piece | What it does |
|---|---|
| **Floating launcher** | Bottom-right bubble; toggles a 380×560 panel |
| **Session ID** | Persisted in `localStorage`; rotated after 30 min idle (see `getSessionId()`) |
| **Message stream** | `messages` state, `fetch('/api/chat')` per user turn, typing indicator |
| **Suggested questions** | Loaded from `/api/config` on first open; rendered as quick-tap chips |
| **`LeadFormCard`** | Triggered by the `[SHOW_LEAD_FORM]` token in an assistant reply. Email regex + 15-country dial-code dropdown + 7–15 digit phone validation |
| **`BookingCard`** | Triggered by the `[SHOW_BOOKING]` token. Embeds Cal.com inline via `@calcom/embed-react` with `theme: 'dark'`, brand colour `#FF6820` |
| **Token stripping** | The `Message` component strips `[SHOW_LEAD_FORM]`, `[SHOW_BOOKING]`, raw `cal.com` URLs, and markdown artefacts before display |

### Trigger token protocol

The LLM emits special tokens that the frontend looks for and renders as inline UI:

| Token | Where emitted | What the frontend does |
|---|---|---|
| `[SHOW_LEAD_FORM]` | Rule 2b — user wants to "speak with team" / get a callback | Renders the contact form below the message |
| `[SHOW_BOOKING]` | Rule 2 — user wants to book a call / see a demo / pick a time | Renders the Cal.com calendar below the message |

This keeps UI orchestration server-driven (system prompt) instead of brittle keyword matching on the client.

---

## API surface

| Method + Path | Purpose | Auth |
|---|---|---|
| `POST /api/chat` | Send `{messages, session_id}` → returns `{reply}` | None (rate-limited per session_id) |
| `POST /api/leads` | Save `{session_id, name, email, phone, messages}` | None |
| `GET /api/config` | Returns `{suggested_questions, booking_link}` | None |
| `GET /health` | Liveness check (`{status: 'ok'}`) | None |

---

## Notable design choices

- **Single-file backend, single-file widget.** No framework on the server, no build step beyond Vite. The whole app is ~1300 LOC and stays grep-able. Intentional.
- **System prompt is the orchestrator.** Booking flow, lead capture, off-topic refusal, and greeting handling are all rules in one prompt. Adding a new behavior usually means editing the prompt, not the code.
- **Trigger tokens over function calling.** Gemini function calling exists, but token strings (`[SHOW_BOOKING]`) keep the path provider-agnostic — the same code worked when we swapped OpenRouter → Gemini.
- **File fallback for Supabase.** If `SUPABASE_URL` / `SUPABASE_ANON_KEY` aren't set, leads land in `backend/leads.json` instead. Same upsert semantics, same shape.
- **Local greeting handler bypasses the LLM.** Greetings + closers ("thanks", "ok", "bye") are deterministic strings — no API call, no quota, no variance.
- **Lead persistence is upsert-by-session.** A visitor who fills the form, comes back, and adds a phone gets one updated row, not two.
- **Validation is client-side only.** Sufficient for a marketing-site lead form; not appropriate if the same backend ever exposed admin routes (it doesn't).
- **No streaming.** Replies are capped at 120 tokens and arrive in one shot — streaming added complexity without a perceivable benefit at that length.

---

## What's NOT in the repo

- No tests yet — the surface is small enough that manual smoke-testing has covered it. The natural first tests are an integration test for `/api/chat` (mock the Gemini fetch) and a Playwright run of the lead form.
- No CI/CD — Replit handles deploys.
- No analytics SDK — the JSONL log + Supabase rows are enough for now.
- No auth — the bot is public; nothing it returns is sensitive.
