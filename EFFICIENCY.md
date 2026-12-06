# Efficiency

## Measured analysis time

Time for one `analyzeNetwork` call (forecast, FEFO simulation, redistribution and procurement for the whole network), measured in Node on seeded simulated networks with 30 days of usage history per line:

| Network | Stock lines | Request size | Analysis time |
| --- | --- | --- | --- |
| Brief example (3 × 3) | 9 | 3 KB | 0.5 ms |
| Simulated, default (8 facilities × 6 medicines) | 48 | 17 KB | 8 ms |
| Simulated (20 × 30) | 600 | 169 KB | 22 ms |
| Simulated, form maximum (30 × 60) | 1,800 | 485 KB | 63 ms |

The JSON body limit is 1 MB, which fits the largest network the form offers with headroom; anything larger is refused with 413 before it is parsed.

## Algorithmic cost

| Step | Cost | Note |
| --- | --- | --- |
| Forecast | O(d) per stock line, d = usage days (≤ 365) | One pass each for the moving average, trend and spread |
| Stockout probability | O(1) per line | Closed-form normal tail with the Abramowitz & Stegun erf approximation; no sampling |
| FEFO simulation | O(h × b) per line, h = days simulated, b = batches | Stops as soon as stock runs out or the last batch expires |
| Redistribution | Per medicine: receivers sorted by urgency, then for each receiver its incoming routes (at most F) sorted by cost: O(F² log F) worst case, F = facilities | Routes failing cold chain, transit + 24 h before expiry, or capacity are dropped before any stock moves |
| Procurement and budget | O(n log n) over orders | One sort by VEN class, risk and days left |

The only super-linear step is matching routes within one medicine, bounded by the number of facilities (at most 50), not by the number of stock lines.

## Server

- **One analysis per request.** `analyzeNetwork` runs once and its result is shared by the matrix, transfers, orders, the AI digest and the what-if comparison, so no number is computed twice.
- **AI cache.** Gemini replies are cached for 15 minutes in a bounded LRU cache (200 entries), keyed on the task and the digest. A repeat of the same question costs no model call. Fallback answers are not cached, so a temporary Gemini failure does not stick.
- **Small prompts.** The model receives a digest (the 8 most urgent risks, 8 transfers and 8 orders, with names), not the raw usage history.
- **10-second timeout** on every Gemini call, one retry on a 429 or 5xx, then the deterministic fallback.
- **Standalone build.** `output: "standalone"` ships only the server files Next.js needs, which keeps the Cloud Run image small and cold starts short.

## Client

- **Stale answers are dropped.** Each analysis request carries an id; a slower answer for an older input is ignored instead of overwriting a newer one.
- **Re-analysis only on real change.** The effect re-runs when the network, the budget or the set of approved transfers changes. Approved ids are compared by content, not by array identity, so re-renders do not trigger requests.
- **Derived lists are memoised** (`useMemo` / `useCallback`, 36 uses) so tab switches do not recompute tables.
- **Fonts** are self-hosted through `next/font` with `display: swap`: no layout shift and no request to a third-party font server at runtime.
- **Charts are plain SVG** drawn from the analysis (network map, sparklines, expiry bars); no charting library is shipped.
- **Five runtime dependencies** in total: `next`, `react`, `react-dom`, `zod`, `@google/genai` (the last is server-only).
