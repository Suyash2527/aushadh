import { GoogleGenAI, type Schema } from "@google/genai";
import type { z } from "zod";
import { SYSTEM_INSTRUCTION } from "./prompts";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 10_000;

/** Parameters for a single structured Gemini JSON generation request. */
export interface GeminiRequest<T> {
  prompt: string;
  responseSchema: Schema;
  zodSchema: z.ZodType<T>;
  systemInstruction?: string;
}

/** Return true when a server-only GEMINI_API_KEY is configured. */
export function isAiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return typeof key === "string" && key.trim().length > 0;
}

/** Detect transient rate-limit (429) or server (5xx) errors eligible for one retry. */
function isRetryableStatus(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const rawStatus = Reflect.get(error, "status");
  const status = typeof rawStatus === "number" ? rawStatus : Number(rawStatus);
  if (status === 429 || (status >= 500 && status < 600)) return true;
  const message = error instanceof Error ? error.message : "";
  return /\b(429|500|502|503|504)\b/.test(message);
}

/** Execute one generateContent call guarded by a 10-second AbortController timeout. */
async function callOnceWithTimeout(
  ai: GoogleGenAI,
  model: string,
  req: GeminiRequest<unknown>,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const response = await ai.models.generateContent({
      model,
      contents: req.prompt,
      config: {
        systemInstruction: req.systemInstruction ?? SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: req.responseSchema,
        temperature: 0.2,
        abortSignal: controller.signal,
      },
    });
    return typeof response.text === "string" ? response.text : null;
  } finally {
    clearTimeout(timer);
  }
}

/** Parse raw JSON text and re-validate against the caller's Zod schema. */
function parseAndValidate<T>(text: string | null, zodSchema: z.ZodType<T>): T | null {
  if (text === null) return null;
  const parsed: unknown = JSON.parse(text);
  const validated = zodSchema.safeParse(parsed);
  return validated.success ? validated.data : null;
}

/** Call Gemini with 10 s timeout, 1 retry on 429/5xx, and Zod validation; returns null on any failure. */
export async function generateStructuredJson<T>(req: GeminiRequest<T>): Promise<T | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const ai = new GoogleGenAI({ apiKey });
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const text = await callOnceWithTimeout(ai, model, req);
      return parseAndValidate(text, req.zodSchema);
    } catch (error) {
      if (attempt === 0 && isRetryableStatus(error)) continue;
      return null;
    }
  }
  return null;
}
