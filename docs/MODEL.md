# Aushadh Supply Intelligence Model

All mathematical formulas, inputs, and parameter sources used in `src/lib`.

## 1. Consumption Forecasting (`src/lib/forecast/consumption.ts`)

- **Exponential Moving Average (EMA)**:
  - Formula: $E_0 = u_0$, $E_t = \alpha u_t + (1 - \alpha) E_{t-1}$ for $t = 1 \dots n-1$.
  - Inputs: `dailyUsage` ($u_0 \dots u_{n-1}$, oldest to newest), $\alpha = 0.3$ (`FORECAST_EMA_ALPHA`, **assumption**: balances sensitivity to recent consumption shifts against daily noise).
- **Linear Trend (Ordinary Least Squares Slope)**:
  - Formula: $\beta = \frac{\sum_{t=0}^{n-1} (t - \bar{t})(u_t - \bar{u})}{\sum_{t=0}^{n-1} (t - \bar{t})^2}$.
  - Source: Standard ordinary least squares linear regression.
- **Demand Spread (Sample Standard Deviation)**:
  - Formula: $\sigma = \sqrt{\frac{1}{n - 1} \sum_{t=0}^{n-1} (u_t - \bar{u})^2}$ for $n > 1$, else $0$.
  - Source: Sample standard deviation with Bessel's correction.
- **Forecast Daily Usage**:
  - Formula: $\hat{\mu} = \max\left(0,\; E_{n-1} + \beta \cdot \frac{H}{2}\right)$.
  - Inputs: Horizon $H = 7$ days (`FORECAST_HORIZON_DAYS`, **assumption**: aligns with weekly review cycle).

## 2. FEFO Expiry Simulation (`src/lib/expiry/fefo.ts`)

- Batches are sorted ascending by `expiryDate`, then `batchId`.
- On each integer day $d \ge 0$ from `asOf`, batches with `daysToExpiry <= d` expire unused; remaining batches serve daily demand $\hat{\mu}$ earliest-expiry first.
- **Usable Stock**: $S_{\text{usable}} = \sum_b \text{unitsUsed}_b$ when $\hat{\mu} > 0$, or $\sum_{b:\, \text{daysToExpiry}_b > 0} \text{qty}_b$ when $\hat{\mu} = 0$.
- **Expiring Unused**: $\text{unitsExpiringUnused}_b = \text{qty}_b - \text{unitsUsed}_b$.

## 3. Stockout Risk & Probability (`src/lib/forecast/stockout.ts`)

- **Days Left**: $\text{daysLeft} = \frac{S_{\text{usable}}}{\hat{\mu}}$ (`null` with `hasNoStockoutRisk: true` when $\hat{\mu} = 0$, preventing `Infinity` → `null` serialization ambiguity).
- **Lead-Time Stockout Probability**:
  - Formula: $P_{\text{stockout}} = 1 - \Phi\left(\frac{S_{\text{usable}} - \hat{\mu} L}{\sigma \sqrt{L}}\right)$, where $\Phi(z) = \frac{1}{2}\left(1 + \operatorname{erf}\left(\frac{z}{\sqrt{2}}\right)\right)$.
  - Approximation for $\operatorname{erf}(x)$: Abramowitz & Stegun, *Handbook of Mathematical Functions*, Formula 7.1.26 ($p = 0.3275911$, $a_1 \dots a_5$).
  - Edge cases: $P_{\text{stockout}} = 0$ if $\hat{\mu} \le 0$; $P_{\text{stockout}} = 1$ if $\hat{\mu} > 0$ and $S_{\text{usable}} \le 0$.
- **Risk Tier**:
  - `critical`: $\text{daysLeft} \le L$
  - `warning`: $L < \text{daysLeft} \le 2L$
  - `ok`: $\text{daysLeft} > 2L$

## 4. Redistribution Constraints & Matching (`src/lib/redistribution/`)

- **Route Feasibility** (`constraints.ts`):
  - Directed route $(i \to j)$ exists;
  - If `medicine.isColdChain` is true, both `route.hasColdChain` and `destinationFacility.hasColdChain` must be true;
  - Expiry buffer: $\text{transitHours} + 24 < \text{daysToExpiry} \times 24$ (`TRANSIT_SAFETY_HOURS = 24`, **assumption**: receiving and QA buffer);
  - Capacity: $0 < \text{qty} \le \text{capacityUnits}$.
- **Donor Floor & Receiver Need** (`match.ts`):
  - Target floor: $F = \hat{\mu} \cdot (L + 7)$ (`SAFETY_BUFFER_DAYS = 7`, **assumption**: one-week buffer above lead time).
  - Donor surplus: $S_{\text{usable}} - F$, prioritizing batches with `unitsExpiringUnused > 0` first, then earliest expiry.
  - Receivers (`critical` before `warning`, then ascending `daysLeft`) are filled to need $F - S_{\text{usable}}$ via cheapest valid routes without pushing any donor below $F$.

## 5. Procurement & Budget Allocation (`src/lib/procurement/`)

- **Safety Stock**: $SS = z_{\text{VEN}} \cdot \sigma \cdot \sqrt{L}$.
  - Service-level $z$-scores (`Z_SCORE_BY_VEN`): `vital = 2.33` ($\approx 99\%$), `essential = 1.65` ($\approx 95\%$), `non_essential = 1.28` ($\approx 90\%$).
  - Source: Silver, Pyke & Thomas, *Inventory and Production Management in Supply Chains* (standard normal service-level quantiles) combined with the WHO Essential Medicines VEN framework.
- **Reorder Point**: $ROP = \hat{\mu} L + SS$.
- **Order-Up-To Target**: $S_{\text{target}} = \hat{\mu} (L + R) + SS$, where $R = 14$ days (`REVIEW_PERIOD_DAYS = 14`, **assumption**: biweekly review cycle).
- **Order Quantity**:
  - $Q_{\text{raw}} = \max\left(0,\; S_{\text{target}} - (S_{\text{usable}} + \text{approvedInboundTransfers} - \text{unitsExpiringBeforeArrival})\right)$.
  - Note: $S_{\text{usable}}$ from FEFO already excludes local units expiring unused, so `unitsExpiringBeforeArrival` must not re-subtract FEFO expiry.
  - Rounded UP to integer multiples of `packSize`: $\lceil Q_{\text{raw}} / \text{packSize} \rceil \times \text{packSize}$.
- **Order-By Date**: $\text{asOf} + \max(0, \lfloor \text{daysLeft} - L \rfloor)$ (`null` when `hasNoStockoutRisk` is true).
- **Budget Allocation** (`budget.ts`): Greedy allocation in strict VEN priority (`vital` > `essential` > `non_essential`), then risk (`critical` > `warning` > `ok`), marking remaining orders `deferred` with `shortfallInr`.

## 6. Unified Network Analysis Pipeline (`src/lib/analysis/`)

- **`analyzeNetwork(network, options?)`** (`network.ts`): Runs the deterministic pipeline in order:
  1. `forecastConsumption` per facility-medicine stock record;
  2. `simulateFefo` to separate `usableStock` from `expiringUnits`;
  3. `assessStockout` for `daysLeft`, `hasNoStockoutRisk`, `probability`, and `risk`;
  4. `suggestExpiryActions` per expiring batch;
  5. `matchRedistribution` across valid routes and donor safety floors;
  6. `computeReorder` per row counting only approved inbound transfers (`approvedProposalIds`) without double-counting FEFO expiry;
  7. `allocateBudget` against optional `budgetInr` (defaults to full requirement when omitted);
  8. Aggregates `totals`: `criticalCount`, `warningCount`, `unitsAtRiskOfExpiry`, `unitsSavedByProposals`, `totalOrderCostInr`, and `totalDeferredCostInr`.
- **What-If Engine (`scenario-change.ts`)**: Applies `demand_change` ($\text{dailyUsage} \times (1 + \text{percent}/100)$), `route_closed` (removes directed route), or `lead_time_change` (updates medicine `leadTimeDays`) immutably so `analyzeNetwork` produces deterministic `before` and `after` results.
