# Aushadh

**A district medicine supply ledger: it predicts stockouts, finds stock that will expire unused, proposes transfers between facilities, and plans what to order, with every transfer approved by a person.**

**Live:** https://aushadh-320835628255.asia-south1.run.app

Aushadh (औषध, "medicine") is built for a district pharmacist responsible for a hospital, community health centres and primary health centres.

## Chosen vertical

**Healthcare: medicine supply intelligence for public health facilities.**

In a district, one facility runs out of a medicine while another a few hours away holds the same medicine until it expires. Stock is tracked facility by facility, orders are placed after shelves are empty, and nobody sees the whole network. Aushadh puts the network on one screen and answers four questions every morning:

1. Where will a medicine run out, and how sure are we?
2. Which batches will expire before they are dispensed?
3. Which facility can safely send stock to which, within expiry, cold-chain and route limits?
4. What must be ordered, by when, and what fits in the budget?

## Approach and logic

The numbers come from tested, deterministic code. The AI explains them; it never computes them.

```
network snapshot ──► forecast ──► FEFO expiry ──► redistribution ──► procurement ──► analysis
                                                                                        │
                       Gemini brief / answers / what-if (grounded, with fallback) ◄─────┘
```

`analyzeNetwork` (`src/lib/analysis/network.ts`) runs these steps in order, and every screen and every AI prompt uses its single result, so the numbers always agree.

| Step | Method | Code |
| --- | --- | --- |
| Forecast | Exponential moving average (α = 0.3) plus least-squares trend over daily usage; sample standard deviation for spread | `src/lib/forecast/consumption.ts` |
| Stockout risk | P(run out before resupply) = 1 − Φ((stock − μL)/(σ√L)); critical if days left ≤ lead time, warning if ≤ 2 × lead time | `src/lib/forecast/stockout.ts` |
| Expiry | Day-by-day first-expiry-first-out simulation; units left in a batch on its expiry date are "expiring unused"; each such batch gets an action: transfer, use first, or return to supplier | `src/lib/expiry/` |
| Redistribution | Each facility keeps a floor of rate × (lead time + 7 days). Facilities below it receive from facilities above it, most urgent first, by the cheapest valid route, using stock that would expire first. A route is valid only if it exists, has cold chain when the medicine needs it, delivers at least 24 h before the batch expires, and has capacity | `src/lib/redistribution/` |
| Procurement | Safety stock z × σ × √L with z = 2.33 / 1.65 / 1.28 for vital / essential / non-essential; order up to lead time + 14-day review + safety stock, net of approved incoming transfers, rounded to packs; budget funds vital first | `src/lib/procurement/` |
| Approval | Proposed → approved → dispatched, or rejected with a reason; every decision logged | `src/lib/workflow/approvals.ts` |

**Keeping the AI honest** (`src/lib/ai/`):

- Gemini (`gemini-2.5-flash`) receives a compact digest of the analysis with names, and answers against a response schema; the reply is validated again with zod.
- Every number in a Gemini sentence must exist in the digest, or the sentence is dropped.
- User text is sanitised and wrapped in `<data>` tags that the system instruction marks as untrusted.
- If Gemini is not configured, times out (10 s) or returns something invalid, a deterministic answer built from the same analysis is shown and labelled as such.

## How the solution works

The default data is the brief's example: Facilities A, B, C are District Hospital A, CHC B and PHC C; Medicines X, Y, Z are Amoxicillin 500mg, Insulin Glargine and ORS Sachet.

| Tab | What the pharmacist sees and does |
| --- | --- |
| **Overview** | "Act now": the three most urgent steps, each opening the right item. KPI tiles. A facility × medicine grid of days left, risk and stockout probability; selecting a cell opens its usage, forecast and batches. A network map of routes and proposed transfers. |
| **Expiry** | Batches that will expire before use, with a timeline and the suggested action. |
| **Transfers** | Each proposal with batch, quantity, transit time, cost, and days of stock before and after for both facilities. Approve, reject with a reason, mark dispatched, print a transfer order. Audit log. |
| **Orders** | What to buy, by when, in packs, in funding priority. Enter a budget to see what is funded and what is deferred. |
| **Ask** | A Gemini situation brief, questions in plain language, and what-if scenarios: demand change, route closed, supplier lead time change. |

**The brief's example, end to end:**

| Statement in the brief | What Aushadh shows |
| --- | --- |
| Facility A runs out of Medicine X in about 4 days | District Hospital A, Amoxicillin: 4.2 days left, critical |
| Part of Facility B's Medicine X will expire | CHC B batch B-X-1: 28 strips will expire unused |
| Propose a transfer | CHC B → District Hospital A, 12 strips of B-X-1, 4 h, ₹400; A goes from 4.2 to 14.2 days, and those strips no longer expire |
| Respect constraints | Insulin Glargine is never proposed for the PHC C route without cold chain |

When the pharmacist approves that transfer, it counts as incoming stock and the order plan recalculates (₹30,190 → ₹29,740).

Data can also come from a seeded **simulated district** (up to 30 facilities × 60 medicines) or a **CSV import** (rows validated, errors reported by row number).

## Assumptions

- Daily usage history of at least 7 days is available per facility and medicine.
- Daily demand is roughly normal and independent from day to day, so lead-time demand has mean μL and spread σ√L.
- Smoothing 0.3, the 7-day donor buffer, the 24-hour receiving margin and the 14-day review period are stated assumptions, not values fitted to real district data. They live in `src/lib/constants.ts`; the reasoning is in [docs/DECISIONS.md](docs/DECISIONS.md).
- Routes, transit times, costs and cold-chain capability are known inputs.
- Stock is counted in whole dispensing units (strips, vials, sachets).
- Approval happens in the browser session; there are no accounts and no database.
- Aushadh plans supply. It gives no clinical or prescribing advice.

## Run locally

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (optional; the fallback works without it)
npm run dev                  # http://localhost:3000
```

```bash
npm run verify          # typecheck + lint + format check + tests
npm run test:coverage   # 114 tests, 97% statement coverage
npm run build           # production build
```

CI runs the same checks on every push (`.github/workflows/ci.yml`). Deployment is a container on Google Cloud Run, with the Gemini key in Secret Manager.

## Project structure

```
src/
  app/          page, layout, API routes: analyze, brief, ask, scenario, import, health
  components/   one folder per tab (overview, expiry, transfers, orders, ask) plus shell and shared
  hooks/        client state: network and analysis, transfers, requests, CSV import, focus
  lib/          domain logic, pure and framework-free
    forecast/ expiry/ redistribution/ procurement/ workflow/ analysis/   the supply engine
    ai/         prompts, Gemini client, grounding, injection guard, fallback
    data/       brief example, simulator, CSV parser
    http/       body limits, rate limit, cache, Content Security Policy
  proxy.ts      per-request CSP nonce
tests/          mirrors src
docs/           design decisions and quality notes
```

## Documentation

| Document | Covers |
| --- | --- |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Each modelling choice, why, and what it costs |
| [docs/MODEL.md](docs/MODEL.md) | Every formula in the supply engine, with its inputs and sources |
| [docs/AI.md](docs/AI.md) | How Gemini is called, prompted, validated and guarded |
| [docs/PROBLEM_ALIGNMENT.md](docs/PROBLEM_ALIGNMENT.md) | Each requirement in the brief and where it is met |
| [docs/CODE_QUALITY.md](docs/CODE_QUALITY.md) | Structure, rules enforced by tooling, conventions |
| [docs/TESTING.md](docs/TESTING.md) | Test strategy and coverage |
| [SECURITY.md](SECURITY.md) | Threats considered and controls |
| [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) | Keyboard, screen reader and visual accessibility |
| [docs/EFFICIENCY.md](docs/EFFICIENCY.md) | Measured analysis time, caching, rendering |
