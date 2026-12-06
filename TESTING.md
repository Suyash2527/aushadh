# Testing

```bash
npm run test            # 114 tests in 33 files
npm run test:coverage   # with coverage (thresholds: lines 90%, functions 90%, branches 80%)
npm run verify          # typecheck + lint + format check + tests
```

## Coverage

Measured with `@vitest/coverage-v8` over `src/lib`, `src/hooks` and `src/components`:

| Statements | Branches | Functions | Lines |
| --- | --- | --- | --- |
| 97.4% | 85.5% | 97.9% | 98.5% |

The thresholds in `vitest.config.mts` fail the run if coverage drops below 90% lines, 90% functions or 80% branches.

## Strategy

**1. The maths is checked against hand-worked numbers.** Forecast, stockout probability, safety stock, reorder point and pack rounding each have a test whose expected values were worked out by hand from the formula, not copied from the code's output.

| Test file | What it pins down |
| --- | --- |
| `forecast/consumption.test.ts` | Moving average, least-squares slope, sample standard deviation, horizon forecast; negative forecasts clamp to 0 |
| `forecast/stockout.test.ts` | erf and normal CDF at known quantiles; probability `1 − Φ((stock − μL)/(σ√L))`; risk tier boundaries; zero usage, stock, spread and lead time |
| `expiry/fefo.test.ts` | Earliest-expiry batch is used first, day by day; leftovers on expiry are counted |
| `procurement/reorder.test.ts` | Safety stock, reorder point, order-up-to, pack rounding, order-by date; expiring units are not counted twice |
| `procurement/budget.test.ts` | Vital before essential, then by risk; shortfall reported for deferred orders |

**2. The brief's own example is a test.** `data/scenario.test.ts` and `redistribution/network-invariants.test.ts` check that Facility A runs out of Medicine X in about 4 days, that part of B's X expires, that a B → A transfer is proposed and raises A's days left, and that a cold-chain medicine is never sent on a route without cold chain.

**3. Invariants on random networks.** `network-invariants.test.ts` generates 40 seeded district networks and checks every proposal: the route exists, cold chain is respected, quantity is positive, the receiver ends with more days of stock, and no donor gives more than its surplus plus stock that would expire anyway.

**4. The AI layer is tested without calling Gemini.** The Gemini client is mocked to return valid JSON, invalid JSON, a timeout, a 429 and a missing key.

| Test file | What it pins down |
| --- | --- |
| `ai/grounding.test.ts` | A sentence with a number that is not in the analysis is dropped; if nothing survives, the fallback is used |
| `ai/guard.test.ts` | User text is trimmed, stripped of control characters, capped at 500 characters, and wrapped in `<data>` tags |
| `ai/gemini-tasks.test.ts` | Valid replies are cached; fallbacks are not; a 429 is retried once; every failure falls back |
| `ai/fallback.test.ts` | The fallback uses names, whole units and correct sentences, and mentions expiry savings only when there are any |

**5. API contracts.** `api/routes.test.ts` calls every route handler: valid requests match their response schema; the largest network the simulated form can produce is accepted; bad input returns 400 without internal details; oversized bodies return 413; the 31st request in a minute returns 429.

**6. The interface, as a user uses it.** Testing Library tests in `tests/components` click through the real dashboard with the API mocked:

- End to end: District Hospital A shows about 4 days of Amoxicillin; approving the CHC B → A transfer raises it.
- Approve, reject (a reason is required), dispatch, the audit log and the printable transfer order.
- Budget input moves orders between funded and deferred, and rejects a negative budget.
- Error states show an alert and a retry that works.
- Keyboard: tabs follow the WAI-ARIA tabs pattern; the detail drawer traps focus, closes on Escape and returns focus.
- `vitest-axe` reports no accessibility violations on the dashboard, every tab, the transfer cards and the CSV import.

## Determinism

Tests do not depend on today's date (the "as of" date is part of the data), on the network, or on random numbers (the simulator uses a seeded `mulberry32` generator).
