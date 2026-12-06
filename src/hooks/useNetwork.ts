"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

/** Re-run postAnalyze whenever the network, budget or approved inbound transfers change. */
function useAnalysis(network: Network, budgetInr: number | null, approvedKey: string) {
  const [analysis, setAnalysis] = useState<NetworkAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [attempt, setAttempt] = useState(0);
  // A counter drops answers from earlier inputs that resolve after a newer request.
  const requestId = useRef(0);

  useEffect(() => {
    requestId.current += 1;
    const id = requestId.current;
    // The ids travel as a JSON string so the effect re-runs on content, not array identity.
    const approvedProposalIds = JSON.parse(approvedKey) as string[];
    setLoading(true);
    setError(null);
    void postAnalyze({
      network,
      approvedProposalIds,
      ...(budgetInr === null ? {} : { budgetInr }),
    }).then((result) => {
      if (id !== requestId.current) return;
      setLoading(false);
      if (result.ok) setAnalysis(result.data);
      else setError(result.error);
    });
  }, [network, budgetInr, approvedKey, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { analysis, loading, error, retry };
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
