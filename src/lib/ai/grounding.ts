import type { BriefResponse, ScenarioExplanation } from "./schemas";

const NUMBER_TOKEN_PATTERN = /-?\d+(?:,\d{3})*(?:\.\d+)?/g;
const ISO_DATE_PATTERN = /(\d{4})-(\d{2})-(\d{2})/g;

/** Numbers a string offers; an ISO date also offers its day and month, as text writes "01 Dec". */
function stringNumbers(text: string): number[] {
  const tokens = (text.match(NUMBER_TOKEN_PATTERN) ?? []).map((t) => Number(t.replace(/,/g, "")));
  const dateParts = [...text.matchAll(ISO_DATE_PATTERN)].flatMap((m) => m.slice(1).map(Number));
  return [...tokens, ...dateParts];
}

/** Collect numeric values and rounded/percentage equivalents from any digest structure. */
export function collectDigestNumbers(digest: unknown): number[] {
  const numbers = new Set<number>();
  const add = (val: number): void => {
    if (!Number.isFinite(val)) return;
    numbers.add(val);
    numbers.add(Math.round(val));
    numbers.add(Math.round(val * 10) / 10);
    if (val >= 0 && val <= 1) {
      numbers.add(Math.round(val * 100));
      numbers.add(Math.round(val * 1000) / 10);
    }
  };
  const visit = (node: unknown): void => {
    if (typeof node === "number") add(node);
    else if (typeof node === "string") {
      for (const n of stringNumbers(node)) add(n);
    } else if (Array.isArray(node)) {
      for (const item of node) visit(item);
    } else if (typeof node === "object" && node !== null) {
      for (const val of Object.values(node)) visit(val);
    }
  };
  visit(digest);
  return [...numbers];
}

/** Extract all numeric tokens from a model-generated text string. */
export function extractTextNumbers(text: string): number[] {
  return (text.match(NUMBER_TOKEN_PATTERN) ?? [])
    .map((t) => Number(t.replace(/,/g, "")))
    .filter(Number.isFinite);
}

/** Check whether every number in a sentence exists in the digest (within 1-decimal rounding). */
export function isTextGrounded(text: string, digestNumbers: readonly number[]): boolean {
  return extractTextNumbers(text).every((num) =>
    digestNumbers.some((allowed) => Math.abs(num - allowed) < 1e-6),
  );
}

/** Split text into sentences and drop any sentence containing ungrounded numbers. */
export function groundSentenceText(
  text: string,
  digestNumbers: readonly number[],
  fallbackText: string,
): string {
  const kept = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && isTextGrounded(s, digestNumbers));
  return kept.length > 0 ? kept.join(" ") : fallbackText;
}

/** Ground a brief response against the digest, falling back when headline or sentences fail. */
export function groundBriefResponse(
  modelOutput: BriefResponse,
  fallback: BriefResponse,
  digestNumbers: readonly number[],
): BriefResponse {
  const headline = isTextGrounded(modelOutput.headline, digestNumbers)
    ? modelOutput.headline
    : fallback.headline;
  const causes = modelOutput.causes.filter((c) => isTextGrounded(c, digestNumbers)).slice(0, 5);
  const actions = modelOutput.actions
    .filter(
      (a) =>
        isTextGrounded(a.action, digestNumbers) &&
        isTextGrounded(a.why, digestNumbers) &&
        isTextGrounded(a.impact, digestNumbers),
    )
    .slice(0, 5);
  const affected = modelOutput.affected
    .filter((a) => a.daysLeft === null || isTextGrounded(String(a.daysLeft), digestNumbers))
    .slice(0, 5);
  return {
    headline,
    causes: causes.length > 0 ? causes : fallback.causes,
    affected: affected.length > 0 ? affected : fallback.affected,
    actions: actions.length > 0 ? actions : fallback.actions,
    source: modelOutput.source,
  };
}

/** Ground a scenario explanation against combined before/after digest numbers. */
export function groundScenarioExplanation(
  modelOutput: ScenarioExplanation,
  fallback: ScenarioExplanation,
  digestNumbers: readonly number[],
): ScenarioExplanation {
  const summary = groundSentenceText(modelOutput.summary, digestNumbers, fallback.summary);
  const keyChanges = modelOutput.keyChanges
    .filter((k) => isTextGrounded(k, digestNumbers))
    .slice(0, 5);
  const recommendation = groundSentenceText(
    modelOutput.recommendation,
    digestNumbers,
    fallback.recommendation,
  );
  return {
    summary,
    keyChanges: keyChanges.length > 0 ? keyChanges : fallback.keyChanges,
    recommendation,
    source: modelOutput.source,
  };
}
