# Decisions

Each entry records a choice, the reason for it and what it costs. Numeric assumptions live in `src/lib/constants.ts`, each with a comment marking it as a standard or an assumption.

## 1. Numbers are computed in code; the AI only explains them

**Choice.** Forecasts, transfers and orders come from deterministic functions. Gemini receives the finished analysis and writes the brief, answers and scenario explanations.

**Why.** A pharmacist acts on these numbers. A model can misread or invent a figure; a function cannot. The same input always produces the same plan, which can be tested and audited.

**Cost.** The AI cannot propose something the model does not already compute. That is intended.

## 2. Every number the AI writes must appear in the analysis

**Choice.** After Gemini replies, each sentence is checked: every number in it must appear in the digest it was given (allowing one-decimal rounding and whole percentages). Sentences that fail are dropped; if nothing is left, the deterministic text is used.

**Why.** Structured output guarantees shape, not truth. This check is cheap and catches the failure that matters most.

**Cost.** A correct sentence with a derived number (for example a difference the model worked out) is dropped. The deterministic text covers the gap.

## 3. Forecast: moving average plus trend

**Choice.** Exponential moving average with smoothing 0.3, a least-squares trend, and the sample standard deviation of daily usage.

**Why.** It is transparent, needs only a week of history (`MIN_USAGE_DAYS = 7`) and reacts to recent change. Facility data at this level is short and noisy, which suits a simple model.

**Assumption.** Smoothing 0.3 balances responsiveness against noise; it is not fitted to real district data.

## 4. Stockout probability from a normal model of lead-time demand

**Choice.** P(stockout) = 1 − Φ((stock − μL) / (σ√L)), where μ is the forecast daily usage, σ its standard deviation and L the supplier lead time. Φ uses the Abramowitz & Stegun 7.1.26 approximation of erf.

**Why.** It turns "days left" into a probability the pharmacist can compare across medicines, in closed form with no simulation.

**Cost.** Demand is assumed independent day to day and roughly normal. With zero spread the probability becomes 0 or 1, which the tests cover.

## 5. Risk tiers by lead time

**Choice.** Critical if days left ≤ lead time; warning if ≤ 2 × lead time; otherwise OK.

**Why.** What matters is not the number of days but whether an order placed today arrives in time.

## 6. First-expiry-first-out, simulated day by day

**Choice.** Usage is drawn from the earliest-expiring batch each day. Units still in a batch on its expiry date are counted as expiring unused. Usable stock excludes them.

**Why.** It matches how stores are meant to dispense, and it separates "units on the shelf" from "units that will actually be used". The brief's B-X-1 batch shows the difference: 60 strips on hand, 28 will expire.

**Rounding.** Usable stock rounds down and expiring stock rounds up (`src/lib/units.ts`), because a part strip cannot be dispensed but still counts as wasted.

## 7. Redistribution: donors keep a floor, expiring stock moves first

**Choice.** Each facility's floor is rate × (lead time + 7 days). A donor at or above its floor may give its surplus over the floor plus any stock that would expire unused there; a donor below its floor gives nothing. Receivers below their floor are filled up to it, most urgent first, from the cheapest valid route, with several donors if needed.

**Constraints.** A route must exist; cold-chain medicines need a cold-chain route; the batch must arrive at least 24 hours before it expires (time for receiving checks); the quantity must fit the route's capacity.

**Why.** A transfer must not create a new shortage at the donor. Moving stock that would otherwise expire saves money without cost to anyone.

**Assumptions.** The 7-day buffer and 24-hour margin are stated assumptions.

## 8. Procurement: safety stock by VEN class

**Choice.** Safety stock = z × σ × √L, with z = 2.33 / 1.65 / 1.28 for vital / essential / non-essential (99%, 95%, 90% service levels; Silver, Pyke & Thomas). Order up to the level covering lead time plus a 14-day review period plus safety stock, minus stock on hand and approved incoming transfers, rounded up to whole packs.

**Why.** VEN classification is the standard way Indian and WHO programmes rank medicines. Vital medicines get a higher service level.

**Budget.** When the budget is short, orders are funded vital first, then by risk and days left; the rest are deferred and the shortfall is shown.

## 9. A person approves every transfer

**Choice.** Proposed → approved → dispatched, or proposed → rejected with a reason of 3 to 200 characters. Illegal transitions raise an error. Every decision goes to an audit log.

**Why.** The brief asks for proposals to authorised personnel. Moving medicines has legal and clinical consequences that a tool should not take on its own.

## 10. Stateless server, no database

**Choice.** The browser sends the network with each request; the server analyses it and returns the result. Approvals live in the browser session.

**Why.** No patient or personal data is stored anywhere, deployment is a single container, and every result can be reproduced from its input.

**Cost.** Approvals do not persist across devices. A production version would add a database and sign-in; the workflow module is already pure and ready for that.

## 11. Fallback is a feature, not an error path

**Choice.** If Gemini is not configured, times out, is rate limited twice or returns invalid output, the brief and answers are built from the analysis by templates. The interface labels which source was used.

**Why.** A district pharmacist needs the answer even when the AI service is down.
