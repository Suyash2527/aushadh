import { cleanup, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, expect, vi } from "vitest";
import { configureAxe } from "vitest-axe";
import {
  AskResponseSchema,
  BriefResponseSchema,
  ImportResponseSchema,
  ScenarioResponseSchema,
} from "../../src/lib/ai/schemas";
import { analyzeNetwork } from "../../src/lib/analysis/network";
import { parseInventoryCsv } from "../../src/lib/data/csv";
import { createDefaultScenario } from "../../src/lib/data/scenario";
import { type Network, NetworkAnalysisSchema, NetworkSchema } from "../../src/lib/schemas";
import { NetworkProvider } from "../../src/components/shared/NetworkContext";

// axe probes icon ligatures through canvas, which jsdom lacks; answering "no context" skips that probe.
HTMLCanvasElement.prototype.getContext = () => null;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  // The active tab lives in the hash; each test starts on Overview.
  window.history.replaceState(null, "", "/");
});

/** The brief's A/B/C network and its analysis, validated by the real schema. */
export const exampleNetwork = createDefaultScenario();
export const exampleAnalysis = NetworkAnalysisSchema.parse(analyzeNetwork(exampleNetwork));

/** Canned AI payloads, each parsed by the schema the client validates against. */
export const briefPayload = BriefResponseSchema.parse({
  headline: "Amoxicillin at District Hospital A runs out in about 4 days",
  causes: ["Usage at A exceeds its single batch"],
  affected: [{ facilityId: "FAC_A", medicineId: "MED_X", daysLeft: 4.2 }],
  actions: [
    { action: "Approve B to A transfer", why: "B holds expiring stock.", impact: "A covered" },
  ],
  source: "fallback",
});
export const askPayload = AskResponseSchema.parse({
  answer: "District Hospital A runs out of Amoxicillin 500mg first.",
  citedRowIds: ["FAC_A:MED_X"],
  isAnswerable: true,
  source: "gemini",
});

type Handler = (body: unknown) => { status: number; data: unknown };

/** Route a request through the real domain code, so mocked responses match production shapes. */
const routes: Record<string, Handler> = {
  "/api/analyze": (body) => {
    const req = body as { network: Network; budgetInr?: number; approvedProposalIds?: string[] };
    const options = {
      ...(req.budgetInr === undefined ? {} : { budgetInr: req.budgetInr }),
      approvedProposalIds: req.approvedProposalIds ?? [],
    };
    const analysis = analyzeNetwork(NetworkSchema.parse(req.network), options);
    return { status: 200, data: NetworkAnalysisSchema.parse(analysis) };
  },
  "/api/brief": () => ({ status: 200, data: briefPayload }),
  "/api/ask": () => ({ status: 200, data: askPayload }),
  "/api/import": (body) => ({
    status: 200,
    data: ImportResponseSchema.parse(parseInventoryCsv(String(body))),
  }),
  "/api/scenario": (body) => {
    const req = body as { network: Network };
    const before = analyzeNetwork(NetworkSchema.parse(req.network));
    const after = analyzeNetwork(NetworkSchema.parse(req.network), { budgetInr: 0 });
    const explanation = {
      summary: "Demand rises at A.",
      keyChanges: ["A runs out sooner"],
      recommendation: "Approve the B to A transfer.",
      source: "fallback",
    };
    return { status: 200, data: ScenarioResponseSchema.parse({ before, after, explanation }) };
  },
};

/** A one-off server error in the API's error envelope. */
export const serverError = {
  status: 503,
  data: { error: { code: "UPSTREAM_ERROR", message: "Service unavailable" } },
};

/** Install a fetch mock; `failOnce` makes the first call to a path return a server error. */
export function mockApi(failOnce: string[] = []) {
  const pending = new Set(failOnce);
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const raw = init?.body === undefined ? undefined : String(init.body);
    const isCsv = url === "/api/import";
    const body = raw === undefined || isCsv ? raw : (JSON.parse(raw) as unknown);
    const handler = routes[url];
    const result = pending.delete(url) || handler === undefined ? serverError : handler(body);
    return new Response(JSON.stringify(result.data), { status: result.status });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Render inside the network lookup provider, as the dashboard does. */
export function renderWithNetwork(ui: ReactElement, network: Network = exampleNetwork) {
  return render(<NetworkProvider network={network}>{ui}</NetworkProvider>);
}

// jsdom has no layout engine, so contrast is checked against the tokens instead (see tokens.css).
const axe = configureAxe({ rules: { "color-contrast": { enabled: false } } });

/** Assert the rendered tree has no axe violations. */
export async function expectNoAxeViolations(container: Element): Promise<void> {
  const results = await axe(container);
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}
