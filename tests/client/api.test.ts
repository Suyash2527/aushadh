import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeNetwork } from "../../src/lib/analysis/network";
import {
  getHealth,
  postAnalyze,
  postAsk,
  postBrief,
  postImportCsv,
  postScenario,
} from "../../src/lib/client/api";
import { createDefaultScenario } from "../../src/lib/data/scenario";

describe("typed client API helpers", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("parses valid responses across all six endpoints", async () => {
    const network = createDefaultScenario();
    const analysis = analyzeNetwork(network);
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(analysis), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            headline: "Ok",
            causes: ["c"],
            affected: [],
            actions: [],
            source: "fallback",
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            answer: "Done",
            citedRowIds: [],
            isAnswerable: true,
            source: "fallback",
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            before: analysis,
            after: analysis,
            explanation: { summary: "S", keyChanges: [], recommendation: "R", source: "fallback" },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ records: [], errors: [] }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "ok", ai: "fallback" }), { status: 200 }),
      );
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    expect((await postAnalyze({ network })).ok).toBe(true);
    expect((await postBrief({ network })).ok).toBe(true);
    expect((await postAsk({ network, question: "Status?" })).ok).toBe(true);
    expect(
      (
        await postScenario({
          network,
          change: { kind: "lead_time_change", medicineId: "MED_X", days: 10 },
        })
      ).ok,
    ).toBe(true);
    expect((await postImportCsv("facility_id,medicine_id,batch_id,qty,expiry_date")).ok).toBe(true);
    expect((await getHealth()).ok).toBe(true);
  });

  it("never throws on server errors, schema mismatches, or network failures", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "RATE_LIMITED", message: "Slow down" } }), {
          status: 429,
        }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ bad: true }), { status: 200 }))
      .mockRejectedValueOnce(new Error("ECONNREFUSED")) as unknown as typeof fetch;

    const r1 = await getHealth();
    expect(r1).toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", message: "Slow down", status: 429 },
    });
    const r2 = await getHealth();
    expect(r2).toEqual({
      ok: false,
      error: {
        code: "INVALID_RESPONSE",
        message: "Response failed schema validation",
        status: 200,
      },
    });
    const r3 = await getHealth();
    expect(r3).toEqual({
      ok: false,
      error: { code: "NETWORK_ERROR", message: "Network request failed" },
    });
  });
});
