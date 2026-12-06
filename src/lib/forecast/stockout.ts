import { ABRAMOWITZ_STEGUN_ERF } from "../constants";

/** Stockout risk classification relative to replenishment lead time. */
export type RiskTier = "critical" | "warning" | "ok";

/** Input parameters for stockout assessment. */
export interface StockoutInput {
  usableStock: number;
  forecastDailyUsage: number;
  standardDeviation: number;
  leadTimeDays: number;
}

/** Stockout horizon, probability, and risk tier output. */
export interface StockoutAssessment {
  daysLeft: number | null;
  hasNoStockoutRisk: boolean;
  stockoutProbability: number;
  risk: RiskTier;
}

/** Approximate error function erf(x) using Abramowitz & Stegun Formula 7.1.26. */
export function approximateErf(value: number): number {
  const sign = value < 0 ? -1 : 1;
  const absValue = Math.abs(value);
  const { a1, a2, a3, a4, a5, p } = ABRAMOWITZ_STEGUN_ERF;
  const term = 1 / (1 + p * absValue);
  const polynomial = ((((a5 * term + a4) * term + a3) * term + a2) * term + a1) * term;
  const magnitude = 1 - polynomial * Math.exp(-absValue * absValue);
  return sign * magnitude;
}

/** Standard normal cumulative distribution function Φ(z). */
export function normalCdf(zScore: number): number {
  return 0.5 * (1 + approximateErf(zScore / Math.SQRT2));
}

/** Classify stockout risk tier from remaining days and lead time. */
export function classifyRisk(daysLeft: number, leadTimeDays: number): RiskTier {
  if (daysLeft <= leadTimeDays) {
    return "critical";
  }
  if (daysLeft <= 2 * leadTimeDays) {
    return "warning";
  }
  return "ok";
}

/** Compute days left, lead-time stockout probability, and risk tier. */
export function assessStockout(input: StockoutInput): StockoutAssessment {
  const { usableStock, forecastDailyUsage, standardDeviation, leadTimeDays } = input;
  if (forecastDailyUsage <= 0) {
    return {
      daysLeft: null,
      hasNoStockoutRisk: true,
      stockoutProbability: 0,
      risk: "ok",
    };
  }
  const safeStock = Math.max(0, usableStock);
  const daysLeft = safeStock / forecastDailyUsage;
  const risk = classifyRisk(daysLeft, leadTimeDays);
  if (safeStock <= 0) {
    return { daysLeft: 0, hasNoStockoutRisk: false, stockoutProbability: 1, risk };
  }
  if (leadTimeDays <= 0) {
    return { daysLeft, hasNoStockoutRisk: false, stockoutProbability: 0, risk };
  }
  const leadDemandMean = forecastDailyUsage * leadTimeDays;
  const leadDemandSpread = standardDeviation * Math.sqrt(leadTimeDays);
  if (leadDemandSpread <= 0) {
    const prob = safeStock < leadDemandMean ? 1 : 0;
    return { daysLeft, hasNoStockoutRisk: false, stockoutProbability: prob, risk };
  }
  const zScore = (safeStock - leadDemandMean) / leadDemandSpread;
  const stockoutProbability = Math.min(1, Math.max(0, 1 - normalCdf(zScore)));
  return { daysLeft, hasNoStockoutRisk: false, stockoutProbability, risk };
}
