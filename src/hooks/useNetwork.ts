"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { type ApiClientError, postAnalyze } from "@/lib/client/api";
import { createDefaultScenario } from "@/lib/data/scenario";
import { simulateNetwork } from "@/lib/data/simulator";
import type { Network, NetworkAnalysis } from "@/lib/schemas";

/** Where the network snapshot comes from. */
export type NetworkSource =
  | { kind: "example" }
  | { kind: "simulated"; seed: number; facilityCount: number; medicineCount: number }
  | { kind: "csv"; network: Network };

/** Network state shared by every section. */
export interface NetworkState {
  source: NetworkSource;
  network: Network;
  analysis: NetworkAnalysis | null;
  loading: boolean;
  error: ApiClientError | null;
  budgetInr: number | null;
  /** Increases on every source change so views holding per-network answers can reset. */
  revision: number;
  selectSource: (source: NetworkSource) => ApiClientError | null;
  setBudget: (budgetInr: number | null) => void;
  setApprovedIds: (ids: readonly string[]) => void;
  retry: () => void;
}

/** Build the network snapshot for a source; the simulator rejects out-of-range sizes. */
function buildNetwork(source: NetworkSource): Network | ApiClientError {
  if (source.kind === "example") return createDefaultScenario();
  if (source.kind === "csv") return source.network;
  try {
    return simulateNetwork(source);
  } catch {
    return { code: "VALIDATION_ERROR", message: "Facility or medicine count is out of range" };
  }
}

function isNetwork(value: Network | ApiClientError): value is Network {
  return "facilities" in value;
}

/** The inputs of one analysis run; a new object means a new run. */
interface AnalysisRequest {
  network: Network;
  budgetInr: number | null;
  approvedKey: string;
  attempt: number;
}

/** The answer to one request: the analysis to show (the last good one) and any error. */
interface SettledAnalysis {
  request: AnalysisRequest;
  analysis: NetworkAnalysis | null;
  error: ApiClientError | null;
}

/** Re-run postAnalyze whenever the network, budget or approved inbound transfers change. */
function useAnalysis(network: Network, budgetInr: number | null, approvedKey: string) {
  const [attempt, setAttempt] = useState(0);
  const request = useMemo<AnalysisRequest>(
    () => ({ network, budgetInr, approvedKey, attempt }),
    [network, budgetInr, approvedKey, attempt],
  );
  const [settled, setSettled] = useState<SettledAnalysis | null>(null);

  useEffect(() => {
    // Answers to an earlier request that arrive after a newer one started are dropped.
    let superseded = false;
    // The ids travel as a JSON string so the request changes on content, not array identity.
    const approvedProposalIds = JSON.parse(request.approvedKey) as string[];
    void postAnalyze({
      network: request.network,
      approvedProposalIds,
      ...(request.budgetInr === null ? {} : { budgetInr: request.budgetInr }),
    }).then((result) => {
      if (superseded) return;
      setSettled((previous) => ({
        request,
        analysis: result.ok ? result.data : (previous?.analysis ?? null),
        error: result.ok ? null : result.error,
      }));
    });
    return () => {
      superseded = true;
    };
  }, [request]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // Loading until the current request has its own answer; earlier errors are not shown meanwhile.
  const loading = settled?.request !== request;
  return {
    analysis: settled?.analysis ?? null,
    loading,
    error: loading ? null : (settled?.error ?? null),
    retry,
  };
}

/** Holds the source, network and analysis; any input change re-runs postAnalyze. */
export function useNetwork(): NetworkState {
  const [source, setSource] = useState<NetworkSource>({ kind: "example" });
  const [network, setNetwork] = useState<Network>(createDefaultScenario);
  const [budgetInr, setBudget] = useState<number | null>(null);
  const [approvedKey, setApprovedKey] = useState("[]");
  const [revision, setRevision] = useState(0);
  const result = useAnalysis(network, budgetInr, approvedKey);

  const selectSource = useCallback((next: NetworkSource) => {
    const built = buildNetwork(next);
    if (!isNetwork(built)) return built;
    setSource(next);
    setNetwork(built);
    setBudget(null);
    setApprovedKey("[]");
    setRevision((n) => n + 1);
    return null;
  }, []);

  const setApprovedIds = useCallback((ids: readonly string[]) => {
    setApprovedKey(JSON.stringify([...ids].sort()));
  }, []);

  return {
    source,
    network,
    budgetInr,
    revision,
    selectSource,
    setBudget,
    setApprovedIds,
    ...result,
  };
}
