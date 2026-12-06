import { LruTtlCache, buildCacheKey } from "../http/cache";
import type { NetworkAnalysis } from "../schemas";
import { generateStructuredJson } from "./client";
import { buildFallbackAsk, buildFallbackBrief } from "./fallback";
import { buildFallbackScenarioExplanation } from "./fallback-scenario";
import { ASK_GEMINI_SCHEMA, BRIEF_GEMINI_SCHEMA, SCENARIO_GEMINI_SCHEMA } from "./gemini-schemas";
import {
  collectDigestNumbers,
  groundBriefResponse,
  groundScenarioExplanation,
  groundSentenceText,
} from "./grounding";
import { sanitizeUserText } from "./guard";
import type { NameBook } from "./names";
import {
  buildAskPrompt,
  buildBriefPrompt,
  buildNetworkDigest,
  buildScenarioPrompt,
} from "./prompts";
import {
  AskModelOutputSchema,
  type AskResponse,
  BriefModelOutputSchema,
  type BriefResponse,
  type ScenarioChange,
  type ScenarioExplanation,
  ScenarioExplanationOutputSchema,
} from "./schemas";

const aiCache = new LruTtlCache<unknown>();

/** Clear the shared AI response cache (used in tests). */
export function clearAiCache(): void {
  aiCache.clear();
}

/** Keep only live answers: a fallback (no key, timeout, bad output) must be retried next time. */
function remember<T extends { source: "gemini" | "fallback" }>(key: string, result: T): T {
  if (result.source === "gemini") aiCache.set(key, result);
  return result;
}

/** Generate a grounded executive brief with 15-minute caching and deterministic fallback. */
export async function generateNetworkBrief(
  analysis: NetworkAnalysis,
  names: NameBook,
  locale: "en" | "hi" = "en",
): Promise<BriefResponse> {
  const digest = buildNetworkDigest(analysis, names);
  const key = buildCacheKey(`brief:${locale}`, digest);
  const cached = aiCache.get(key) as BriefResponse | undefined;
  if (cached !== undefined) return cached;
  const fallback = buildFallbackBrief(analysis, names);
  const raw = await generateStructuredJson({
    prompt: buildBriefPrompt(digest, locale),
    responseSchema: BRIEF_GEMINI_SCHEMA,
    zodSchema: BriefModelOutputSchema,
  });
  if (raw === null) return fallback;
  const numbers = collectDigestNumbers(digest);
  return remember(key, groundBriefResponse({ ...raw, source: "gemini" }, fallback, numbers));
}

/** Answer a sanitized user question grounded strictly in the network digest. */
export async function answerNetworkQuestion(
  analysis: NetworkAnalysis,
  names: NameBook,
  question: string,
): Promise<AskResponse> {
  const safe = sanitizeUserText(question);
  const digest = buildNetworkDigest(analysis, names);
  const key = buildCacheKey("ask", { digest, question: safe.safeText });
  const cached = aiCache.get(key) as AskResponse | undefined;
  if (cached !== undefined) return cached;
  const fallback = buildFallbackAsk(analysis, names, safe.safeText);
  const raw = await generateStructuredJson({
    prompt: buildAskPrompt(digest, safe.wrapped),
    responseSchema: ASK_GEMINI_SCHEMA,
    zodSchema: AskModelOutputSchema,
  });
  if (raw === null) return fallback;
  const validRows = new Set(analysis.rows.map((r) => r.rowId));
  const result: AskResponse = {
    answer: groundSentenceText(raw.answer, collectDigestNumbers(digest), fallback.answer),
    citedRowIds: raw.citedRowIds.filter((id) => validRows.has(id)).slice(0, 20),
    isAnswerable: raw.isAnswerable,
    source: "gemini",
  };
  return remember(key, result);
}

/** Explain deterministic before/after scenario differences using Gemini or fallback. */
export async function explainScenarioImpact(
  before: NetworkAnalysis,
  after: NetworkAnalysis,
  change: ScenarioChange,
  names: NameBook,
): Promise<ScenarioExplanation> {
  const beforeDigest = buildNetworkDigest(before, names);
  const afterDigest = buildNetworkDigest(after, names);
  const key = buildCacheKey("scenario", { beforeDigest, afterDigest, change });
  const cached = aiCache.get(key) as ScenarioExplanation | undefined;
  if (cached !== undefined) return cached;
  const fallback = buildFallbackScenarioExplanation(before, after, change, names);
  const raw = await generateStructuredJson({
    prompt: buildScenarioPrompt(beforeDigest, afterDigest, change),
    responseSchema: SCENARIO_GEMINI_SCHEMA,
    zodSchema: ScenarioExplanationOutputSchema,
  });
  if (raw === null) return fallback;
  const numbers = collectDigestNumbers({ before: beforeDigest, after: afterDigest });
  return remember(key, groundScenarioExplanation({ ...raw, source: "gemini" }, fallback, numbers));
}
