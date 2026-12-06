# Aushadh

**A district medicine supply ledger: it predicts stockouts, finds stock that will expire unused, proposes transfers between facilities, and plans what to order, with every transfer approved by a person.**

**Live:** https://aushadh-320835628255.asia-south1.run.app

Aushadh (औषध, "medicine") is built for a district pharmacist who looks after a hospital, community health centres and primary health centres. It answers four questions every morning:

1. Where will a medicine run out, and how sure are we?
2. Which batches will expire before they are dispensed?
3. Which facility can safely send stock to which, within expiry, cold-chain and route limits?
4. What must be ordered, by when, and what fits in the budget?

## The brief's example, solved

The challenge describes three facilities and three medicines. Aushadh loads that example as its default data ("Brief example (A, B, C)"): Medicine X is Amoxicillin 500mg, Y is Insulin Glargine and Z is ORS Sachet.

| Finding | What Aushadh shows |
| --- | --- |
| Facility A runs out of Medicine X in about 4 days | District Hospital A, Amoxicillin: **4.2 days left, critical** |
| Part of Facility B's stock of X will expire | CHC B batch B-X-1: **28 strips will expire unused** |
| Proposed transfer | **CHC B → District Hospital A, 12 strips**, 4 h transit, ₹400. A goes from 4.2 to 14.2 days, and the 12 strips no longer expire |
| Constraint respected | Insulin cannot go to PHC C on a route without cold chain, so no such transfer is proposed |

Each proposal waits for an authorised person to approve or reject it, and every decision is written to an audit log. Approved transfers count as incoming stock, so the order plan recalculates (₹30,190 → ₹29,740 after the first approval in the example).

## Features

| Area | What it does | Where |
| --- | --- | --- |
| Stockout prediction | Exponential moving average plus trend over daily usage; probability of running out before resupply from a normal model of lead-time demand | `src/lib/forecast/` |
| Expiry intelligence | Day-by-day first-expiry-first-out simulation; each at-risk batch gets an action: transfer, use first, or return to supplier | `src/lib/expiry/` |
| Smart redistribution | Donors keep a floor of lead time + 7 days; routes checked for cold chain, transit + 24 h before expiry, and route capacity; cheapest valid route wins | `src/lib/redistribution/` |
| Procurement planning | Safety stock by VEN class, reorder point, order-up-to level with a 14-day review, rounded to packs, net of approved transfers; budget allocated vital first | `src/lib/procurement/` |
| Approval workflow | Proposed → approved / rejected → dispatched, with reasons and an audit log | `src/lib/workflow/` |
| AI decision support | Gemini writes the situation brief, answers questions and explains what-if scenarios; every number it writes is checked against the analysis | `src/lib/ai/` |
| Data in | Brief example, a seeded simulated district network, or a CSV import | `src/lib/data/` |

## How the AI is kept honest

- **The numbers come from code, not the model.** Forecasts, transfers and orders are computed deterministically. Gemini only explains them.
- **Grounding check.** Every number in a Gemini sentence must appear in the analysis it was given; a sentence with an unknown number is dropped.
- **Structured output.** Gemini answers against a response schema, and the reply is validated again with zod.
- **Prompt-injection guard.** User text is sanitised and wrapped in `<data>` tags that the system instruction marks as untrusted.
- **Always works.** If Gemini is not configured, times out (10 s) or fails validation, a deterministic brief built from the same analysis is shown, labelled as such.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · zod · Google Gen AI SDK (`gemini-2.5-flash`) · Vitest + Testing Library + vitest-axe · ESLint · Prettier · Google Cloud Run.

## Run locally

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (optional; fallback works without it)
npm run dev                  # http://localhost:3000
```

Quality checks:

```bash
npm run verify          # typecheck + lint + format check + tests
npm run test:coverage   # coverage report
```

## Project structure

```
src/
  app/            page, layout and API routes (analyze, brief, ask, scenario, import, health)
  components/     UI by tab: overview, expiry, transfers, orders, ask, plus shell and shared
  hooks/          client state: network, transfers, requests, CSV import
  lib/            domain logic, pure and framework-free
    forecast/  expiry/  redistribution/  procurement/  workflow/  analysis/
    ai/  data/  http/  client/
  proxy.ts        per-request nonce Content Security Policy
tests/            mirrors src/lib and src/components
```

## Documentation

| Document | Covers |
| --- | --- |
| [PROBLEM_ALIGNMENT.md](PROBLEM_ALIGNMENT.md) | Each requirement in the brief and where it is met |
| [CODE_QUALITY.md](CODE_QUALITY.md) | Structure, rules enforced by tooling, conventions |
| [TESTING.md](TESTING.md) | Test strategy, what is covered, coverage figures |
| [SECURITY.md](SECURITY.md) | Threats considered and the controls in place |
| [ACCESSIBILITY.md](ACCESSIBILITY.md) | Keyboard, screen reader and visual accessibility |
| [EFFICIENCY.md](EFFICIENCY.md) | Algorithmic cost, caching, rendering, bundle |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Modelling assumptions and why each was chosen |

## Limits

- Analysis runs per request on the data sent; there is no database, so approvals live in the browser session.
- Forecast parameters (smoothing 0.3, buffer 7 days, review 14 days) are stated assumptions, documented in `src/lib/constants.ts` and `docs/DECISIONS.md`, not values fitted to real district data.
- Aushadh plans supply. It gives no clinical or prescribing advice.
