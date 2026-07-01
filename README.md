# Family Budget — Household Budget App

A fully functional implementation of the **Household Budget** design handed off from
Claude Design (see `../project/Budget dashboard.dc.html`). It's a single-page,
bilingual (EN/FR) household budgeting app with a local SQLite database and an
optional AI "Budget helper" chat.

## Features (from the design)

- **Bilingual EN/FR** — every label + locale-aware amount formatting (`$2,603` ↔ `2 603 $`).
- **Period scope** — Month (any of 12), Season (Winter/Spring/Summer/Fall as quarters), or Year, with a season-tinted 12-month income-vs-expense chart.
- **Editable income** and **expense categories** (add / rename / remove groups and line items) with a live breakdown donut + stacked bar.
- **Actuals logger** — override the plan with what really happened per month; flows into the season/year totals and recolours the chart.
- **Aggressive debt engine** — balance / APR / payment per debt → interest bleed, payoff date, interest remaining, avalanche "attack first" ordering, and interest-saved projection.
- **Surplus allocation** — surplus minus sinking funds, split across attack-debt / emergency / invest by editable %.
- **Sinking funds**, **Goals** with progress rings, **Net worth** (assets − debts), and a **wealth projection**.
- **Budget helper chat** — grounded in the full budget, replies in the selected language.

## Architecture

| Piece | Tech |
|-------|------|
| Frontend | React 19 + **Vite 8** (recreates the design pixel-for-pixel with the exact inline styles) |
| Backend | Node + Express 5, **better-sqlite3** for persistence, Anthropic SDK for the chat |
| Database | Local **SQLite** file (`budget_state` key/value document store, one slice per key) |
| Orchestration | **Docker Compose** — nginx-served frontend + Node backend, SQLite on a named volume |

The design persisted to `localStorage`; here each of those slices (`income`, `plan`,
`goals`, `debts`, `assets`, `sinking`, `alloc`, `actuals`, `returnRate`, `lang`,
`messages`) is stored in SQLite via `GET/PUT /api/state`, so behaviour is identical
but the data now survives on the server.

## Run with Docker Compose

```bash
cd app
cp .env.example .env        # optional: add ANTHROPIC_API_KEY to enable the chat
docker compose up --build
```

Then open **http://localhost:8080**.

- The SQLite database lives on the `budget-data` named volume (persists across restarts).
- Without `ANTHROPIC_API_KEY`, the whole app works; only the chat shows an offline notice.

## Run locally (no Docker)

Two terminals:

```bash
# terminal 1 — backend on :8080
cd app/backend
npm install
DB_PATH=./data/budget.db npm start

# terminal 2 — frontend dev server on :5173 (proxies /api → :8080)
cd app/frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

## API

| Method | Path | Purpose |
|--------|------|---------|
| `GET`  | `/api/health` | Liveness + whether the chat is configured |
| `GET`  | `/api/state` | Full persisted budget document |
| `PUT`  | `/api/state/:key` | Upsert one slice (`{ "value": … }`); `null` clears it |
| `POST` | `/api/chat` | `{ system, messages, lang }` → `{ reply }` (proxied to Anthropic) |

## Configuration

| Env var | Default | Notes |
|---------|---------|-------|
| `ANTHROPIC_API_KEY` | — | Enables the Budget helper chat |
| `ANTHROPIC_MODEL` | `claude-sonnet-5` | Model used for chat replies |
| `DB_PATH` | `/data/budget.db` | SQLite file location |
| `PORT` | `8080` | Backend port |
