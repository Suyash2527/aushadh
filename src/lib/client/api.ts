import { z } from "zod";
import {
  type AskResponse,
  AskResponseSchema,
  type BriefResponse,
  BriefResponseSchema,
  type HealthResponse,
  HealthResponseSchema,
  type ImportResponse,
  ImportResponseSchema,
  type ScenarioChange,
  type ScenarioResponse,
  ScenarioResponseSchema,
} from "../ai/schemas";
import { type Network, type NetworkAnalysis, NetworkAnalysisSchema } from "../schemas";

/** Structured client API error returned when a request or validation fails. */
export interface ApiClientError {
  code: string;
  message: string;
  status?: number;
}
/** Discriminated result returned by all typed client API helpers. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiClientError };

const ApiErrorPayloadSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

/** Execute a fetch call, validate JSON against schema, and never throw on server or network errors. */
async function fetchAndParse<T>(
  url: string,
  init: RequestInit,
  schema: z.ZodType<T>,
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    return { ok: false, error: { code: "NETWORK_ERROR", message: "Network request failed" } };
  }
  let rawJson: unknown;
  try {
    rawJson = await response.json();
  } catch {
    return {
      ok: false,
      error: {
        code: "INVALID_RESPONSE",
        message: "Invalid JSON response",
        status: response.status,
      },
    };
  }
  if (!response.ok) {
    const parsedErr = ApiErrorPayloadSchema.safeParse(rawJson);
    const err = parsedErr.success
      ? parsedErr.data.error
      : { code: "SERVER_ERROR", message: `Request failed with status ${response.status}` };
    return { ok: false, error: { ...err, status: response.status } };
  }
  const validated = schema.safeParse(rawJson);
  return validated.success
    ? { ok: true, data: validated.data }
    : {
        ok: false,
        error: {
          code: "INVALID_RESPONSE",
          message: "Response failed schema validation",
          status: response.status,
        },
      };
}

function postJson<T>(url: string, body: unknown, schema: z.ZodType<T>): Promise<ApiResult<T>> {
  return fetchAndParse(
    url,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    schema,
  );
}

/** Call POST /api/analyze and parse NetworkAnalysis. */
export function postAnalyze(payload: {
  network: Network;
  budgetInr?: number;
  approvedProposalIds?: string[];
}): Promise<ApiResult<NetworkAnalysis>> {
  return postJson("/api/analyze", payload, NetworkAnalysisSchema);
}
/** Call POST /api/brief and parse BriefResponse. */
export function postBrief(payload: {
  network: Network;
  locale?: "en" | "hi";
}): Promise<ApiResult<BriefResponse>> {
  return postJson("/api/brief", payload, BriefResponseSchema);
}
/** Call POST /api/ask and parse AskResponse. */
export function postAsk(payload: {
  network: Network;
  question: string;
}): Promise<ApiResult<AskResponse>> {
  return postJson("/api/ask", payload, AskResponseSchema);
}
/** Call POST /api/scenario and parse ScenarioResponse. */
export function postScenario(payload: {
  network: Network;
  change: ScenarioChange;
}): Promise<ApiResult<ScenarioResponse>> {
  return postJson("/api/scenario", payload, ScenarioResponseSchema);
}
/** Call POST /api/import with raw CSV text and parse ImportResponse. */
export function postImportCsv(csvText: string): Promise<ApiResult<ImportResponse>> {
  return fetchAndParse(
    "/api/import",
    { method: "POST", headers: { "Content-Type": "text/csv" }, body: csvText },
    ImportResponseSchema,
  );
}
/** Call GET /api/health and parse HealthResponse. */
export function getHealth(): Promise<ApiResult<HealthResponse>> {
  return fetchAndParse("/api/health", { method: "GET" }, HealthResponseSchema);
}
