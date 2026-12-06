import { LruTtlCache, buildCacheKey } from "../http/cache";
import type { NetworkAnalysis } from "../schemas";
import { generateStructuredJson } from "./client";
import { buildFallbackAsk, buildFallbackBrief, buildFallbackScenarioExplanation } from "./fallback";
import { ASK_GEMINI_SCHEMA, BRIEF_GEMINI_SCHEMA, SCENARIO_GEMINI_SCHEMA } from "./gemini-schemas";
import {
  collectDigestNumbers,
  groundBriefResponse,
  groundScenarioExplanation,
  groundSentenceText,
} from "./grounding";
import { sanitizeUserText } from "./guard";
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

/** Generate a grounded executive brief with 15-minute caching and deterministic fallback. */
export async function generateNetworkBrief(
  analysis: NetworkAnalysis,
  locale: "en" | "hi" = "en",
): Promise<BriefResponse> {
  const digest = buildNetworkDigest(analysis);
  const key = buildCacheKey(`brief:${locale}`, digest);
  const cached = aiCache.get(key) as BriefResponse | undefined;
  if (cached !== undefined) return cached;
  const fallback = buildFallbackBrief(analysis);
  const raw = await generateStructuredJson({
    prompt: buildBriefPrompt(digest, locale),
    responseSchema: BRIEF_GEMINI_SCHEMA,
    zodSchema: BriefModelOutputSchema,
  });
  const result =
    raw === null
      ? fallback
      : groundBriefResponse({ ...raw, source: "gemini" }, fallback, collectDigestNumbers(digest));
  aiCache.set(key, result);
  return result;
}

/** Answer a sanitized user question grounded strictly in the network digest. */
export async function answerNetworkQuestion(
  analysis: NetworkAnalysis,
  question: string,
): Promise<AskResponse> {
  const safe = sanitizeUserText(question);
  const digest = buildNetworkDigest(analysis);
  const key = buildCacheKey("ask", { digest, question: safe.safeText });
  const cached = aiCache.get(key) as AskResponse | undefined;
  if (cached !== undefined) return cached;
  const fallback = buildFallbackAsk(analysis, safe.safeText);
  const raw = await generateStructuredJson({
    prompt: buildAskPrompt(digest, safe.wrapped),
    responseSchema: ASK_GEMINI_SCHEMA,
    zodSchema: AskModelOutputSchema,
  });
  if (raw === null) {
    aiCache.set(key, fallback);
    return fallback;
  }
  const validRows = new Set(analysis.rows.map((r) => r.rowId));
  const result: AskResponse = {
    answer: groundSentenceText(raw.answer, collectDigestNumbers(digest), fallback.answer),
    citedRowIds: raw.citedRowIds.filter((id) => validRows.has(id)).slice(0, 20),
    isAnswerable: raw.isAnswerable,
    source: "gemini",
  };
  aiCache.set(key, result);
  return result;
}

/** Explain deterministic before/after scenario differences using Gemini or fallback. */
export async function explainScenarioImpact(
  before: NetworkAnalysis,
  after: NetworkAnalysis,
  change: ScenarioChange,
): Promise<ScenarioExplanation> {
  const beforeDigest = buildNetworkDigest(before);
  const afterDigest = buildNetworkDigest(after);
  const key = buildCacheKey("scenario", { beforeDigest, afterDigest, change });
  const cached = aiCache.get(key) as ScenarioExplanation | undefined;
  if (cached !== undefined) return cached;
  const fallback = buildFallbackScenarioExplanation(before, after, change);
  const raw = await generateStructuredJson({
    prompt: buildScenarioPrompt(beforeDigest, afterDigest, change),
    responseSchema: SCENARIO_GEMINI_SCHEMA,
    zodSchema: ScenarioExplanationOutputSchema,
  });
  const result =
    raw === null
      ? fallback
      : groundScenarioExplanation(
          { ...raw, source: "gemini" },
          fallback,
          collectDigestNumbers({ before: beforeDigest, after: afterDigest }),
        );
  aiCache.set(key, result);
  return result;
}
