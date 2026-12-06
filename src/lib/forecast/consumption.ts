import { FORECAST_EMA_ALPHA, FORECAST_HORIZON_DAYS } from "../constants";

/** Summary statistics and forward daily demand forecast. */
export interface ConsumptionForecast {
  ema: number;
  slope: number;
  standardDeviation: number;
  forecastDailyUsage: number;
}

/** Options for consumption forecasting. */
export interface ForecastOptions {
  horizonDays?: number;
  alpha?: number;
}

/** Compute exponential moving average over oldest-to-newest daily usage. */
function computeEma(dailyUsage: readonly number[], alpha: number): number {
  const first = dailyUsage[0];
  if (first === undefined) {
    return 0;
  }
  let ema = first;
  for (let index = 1; index < dailyUsage.length; index += 1) {
    const value = dailyUsage[index] ?? 0;
    ema = alpha * value + (1 - alpha) * ema;
  }
  return ema;
}

/** Compute ordinary least squares slope and sample standard deviation. */
function computeTrendAndSpread(dailyUsage: readonly number[]): {
  slope: number;
  standardDeviation: number;
} {
  const count = dailyUsage.length;
  if (count <= 1) {
    return { slope: 0, standardDeviation: 0 };
  }
  const meanX = (count - 1) / 2;
  const meanY = dailyUsage.reduce((sum, value) => sum + value, 0) / count;
  let covSum = 0;
  let varXSum = 0;
  let varYSum = 0;
  for (let index = 0; index < count; index += 1) {
    const dx = index - meanX;
    const dy = (dailyUsage[index] ?? 0) - meanY;
    covSum += dx * dy;
    varXSum += dx * dx;
    varYSum += dy * dy;
  }
  const slope = varXSum === 0 ? 0 : covSum / varXSum;
  // Bessel's correction (count - 1) provides an unbiased sample variance estimate.
  const standardDeviation = Math.sqrt(varYSum / (count - 1));
  return { slope, standardDeviation };
}

/** Forecast daily medicine consumption using EMA plus linear trend over half the horizon. */
export function forecastConsumption(
  dailyUsage: readonly number[],
  options: ForecastOptions = {},
): ConsumptionForecast {
  if (dailyUsage.length === 0) {
    return { ema: 0, slope: 0, standardDeviation: 0, forecastDailyUsage: 0 };
  }
  const alpha = options.alpha ?? FORECAST_EMA_ALPHA;
  const horizonDays = options.horizonDays ?? FORECAST_HORIZON_DAYS;
  const ema = computeEma(dailyUsage, alpha);
  const { slope, standardDeviation } = computeTrendAndSpread(dailyUsage);
  const forecastDailyUsage = Math.max(0, ema + slope * (horizonDays / 2));
  return { ema, slope, standardDeviation, forecastDailyUsage };
}
