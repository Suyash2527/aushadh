/** Exponential moving average smoothing factor (assumption: balances responsiveness vs noise). */
export const FORECAST_EMA_ALPHA = 0.3;

/** Default forward forecast horizon in days (assumption: matches weekly review window). */
export const FORECAST_HORIZON_DAYS = 7;

/** Extra safety buffer days held above lead time (assumption: guards against delivery jitter). */
export const SAFETY_BUFFER_DAYS = 7;

/** Procurement review cycle in days (assumption: biweekly replenishment ordering). */
export const REVIEW_PERIOD_DAYS = 14;

/** Safety margin hours required before batch expiry after transit (assumption: QA and receiving). */
export const TRANSIT_SAFETY_HOURS = 24;

/** Maximum facilities supported in a single network snapshot (assumption: district scale bound). */
export const MAX_FACILITIES = 50;

/** Maximum medicines supported in a single network snapshot (assumption: essential list bound). */
export const MAX_MEDICINES = 200;

/** Largest simulated network the form offers (assumption: a large district; about 0.5 MB of JSON). */
export const SIMULATED_MAX_FACILITIES = 30;

/** Most medicines the simulated-network form offers (assumption: a district's tracked list). */
export const SIMULATED_MAX_MEDICINES = 60;

/** Minimum historical daily usage observations required for forecasting (assumption: one week). */
export const MIN_USAGE_DAYS = 7;

/** Maximum historical daily usage observations stored per stock record (assumption: one year). */
export const MAX_USAGE_DAYS = 365;

/** Maximum batches per facility-medicine stock record (assumption: operational bound). */
export const MAX_BATCHES_PER_RECORD = 200;

/** Standard normal z-scores by VEN tier (Silver, Pyke & Thomas, Inventory Management: 99%, 95%, 90%). */
export const Z_SCORE_BY_VEN = {
  vital: 2.33,
  essential: 1.65,
  non_essential: 1.28,
} as const;

/** Numeric priority rank for VEN tiers (WHO Essential Medicines VEN framework). */
export const VEN_PRIORITY = {
  vital: 0,
  essential: 1,
  non_essential: 2,
} as const;

/** Rational approximation constants for erf(x) (Abramowitz & Stegun, Formula 7.1.26). */
export const ABRAMOWITZ_STEGUN_ERF = {
  a1: 0.254829592,
  a2: -0.284496736,
  a3: 1.421413741,
  a4: -1.453152027,
  a5: 1.061405429,
  p: 0.3275911,
} as const;

/** Minimum length for rejection audit reason (assumption: prevents empty rationales). */
export const REJECTION_REASON_MIN_LENGTH = 3;

/** Maximum length for rejection audit reason (assumption: bounded log field). */
export const REJECTION_REASON_MAX_LENGTH = 200;

/** Hours in a calendar day (SI/calendar standard). */
export const HOURS_PER_DAY = 24;

/** Milliseconds in a calendar day (SI/calendar standard). */
export const MS_PER_DAY = 86_400_000;
