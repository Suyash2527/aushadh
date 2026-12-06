import { beforeEach, describe, expect, it } from "vitest";
import { GET as getHealthRoute } from "../../src/app/api/health/route";
import { POST as postAnalyzeRoute } from "../../src/app/api/analyze/route";
import { POST as postAskRoute } from "../../src/app/api/ask/route";
import { POST as postBriefRoute } from "../../src/app/api/brief/route";
import { POST as postImportRoute } from "../../src/app/api/import/route";
import { POST as postScenarioRoute } from "../../src/app/api/scenario/route";
import {
  AskResponseSchema,
  BriefResponseSchema,
  HealthResponseSchema,
  ImportResponseSchema,
  ScenarioResponseSchema,
} from "../../src/lib/ai/schemas";
import { clearAiCache } from "../../src/lib/ai/tasks";
import { createDefaultScenario } from "../../src/lib/data/scenario";
import { simulateNetwork } from "../../src/lib/data/simulator";
import { SIMULATED_MAX_FACILITIES, SIMULATED_MAX_MEDICINES } from "../../src/lib/constants";
import { resetRateLimitStore } from "../../src/lib/http/rate-limit";
import { NetworkAnalysisSchema } from "../../src/lib/schemas";

function jsonReq(url: string, body: unknown, ip = "192.0.2.1"): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("API route contracts", () => {
  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    resetRateLimitStore();
    clearAiCache();
  });

  it("validates analyze, brief, ask, scenario, import, and health contracts", async () => {
    const network = createDefaultScenario();
    const analyzeRes = await postAnalyzeRoute(jsonReq("http://localhost/api/analyze", { network }));
    expect(analyzeRes.status).toBe(200);
    expect(NetworkAnalysisSchema.safeParse(await analyzeRes.json()).success).toBe(true);

    const briefRes = await postBriefRoute(
      jsonReq("http://localhost/api/brief", { network, locale: "hi" }),
    );
    expect(briefRes.status).toBe(200);
    expect(BriefResponseSchema.safeParse(await briefRes.json()).success).toBe(true);

    const askRes = await postAskRoute(
      jsonReq("http://localhost/api/ask", { network, question: "Which row is critical?" }),
    );
    expect(askRes.status).toBe(200);
    expect(AskResponseSchema.safeParse(await askRes.json()).success).toBe(true);
  });

  it("validates scenario changes, CSV import, and health status", async () => {
    const network = createDefaultScenario();
    const scenRes = await postScenarioRoute(
      jsonReq("http://localhost/api/scenario", {
        network,
        change: { kind: "demand_change", facilityId: "FAC_A", medicineId: "MED_X", percent: 50 },
      }),
    );
    expect(scenRes.status).toBe(200);
    expect(ScenarioResponseSchema.safeParse(await scenRes.json()).success).toBe(true);

    const csvReq = new Request("http://localhost/api/import", {
      method: "POST",
      headers: { "Content-Type": "text/csv", "x-forwarded-for": "192.0.2.2" },
      body: "facility_id,medicine_id,batch_id,qty,expiry_date\nFAC_A,MED_X,B1,10,2027-01-01",
    });
    const impRes = await postImportRoute(csvReq);
    expect(impRes.status).toBe(200);
    expect(ImportResponseSchema.safeParse(await impRes.json()).success).toBe(true);

    const healthRes = await getHealthRoute(new Request("http://localhost/api/health"));
    expect(healthRes.status).toBe(200);
    expect(HealthResponseSchema.parse(await healthRes.json())).toEqual({
      status: "ok",
      ai: "fallback",
    });
  });
});

describe("API error handling (400, 413, 429)", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("returns 400 on invalid payloads and malformed JSON without leaking internals", async () => {
    const badJson = await postAnalyzeRoute(jsonReq("http://localhost/api/analyze", "{bad"));
    expect(badJson.status).toBe(400);
    const badSchema = await postScenarioRoute(
      jsonReq("http://localhost/api/scenario", {
        network: createDefaultScenario(),
        change: { kind: "bad" },
      }),
    );
    expect(badSchema.status).toBe(400);
    const badCsvType = await postImportRoute(jsonReq("http://localhost/api/import", "a,b"));
    expect(badCsvType.status).toBe(400);
  });

  it("accepts the largest network the simulated form can produce", async () => {
    const network = simulateNetwork({
      facilityCount: SIMULATED_MAX_FACILITIES,
      medicineCount: SIMULATED_MAX_MEDICINES,
      seed: 7,
    });
    const res = await postAnalyzeRoute(jsonReq("http://localhost/api/analyze", { network }));
    expect(res.status).toBe(200);
  });

  it("returns 413 on oversized JSON or CSV payloads and 429 when rate limit is exceeded", async () => {
    const bigJson = "x".repeat(1025 * 1024);
    expect((await postAnalyzeRoute(jsonReq("http://localhost/api/analyze", bigJson))).status).toBe(
      413,
    );

    const bigCsv = new Request("http://localhost/api/import", {
      method: "POST",
      headers: { "Content-Type": "text/csv", "x-forwarded-for": "192.0.2.9" },
      body: "a".repeat(257 * 1024),
    });
    expect((await postImportRoute(bigCsv)).status).toBe(413);

    for (let i = 0; i < 30; i += 1) {
      const ok = await getHealthRoute(
        new Request("http://localhost/api/health", {
          headers: { "x-forwarded-for": "198.51.100.7" },
        }),
      );
      expect(ok.status).toBe(200);
    }
    const limited = await getHealthRoute(
      new Request("http://localhost/api/health", {
        headers: { "x-forwarded-for": "198.51.100.7" },
      }),
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
  });
});
