"use client";

import { type ReactNode, createContext, useContext, useMemo } from "react";
import type { Network } from "@/lib/schemas";
import { type Lookup, buildLookup } from "./lookup";

const LookupContext = createContext<Lookup | null>(null);

/** Provide name lookups for the current network to every section below. */
export function NetworkProvider({ network, children }: { network: Network; children: ReactNode }) {
  const lookup = useMemo(() => buildLookup(network), [network]);
  return <LookupContext.Provider value={lookup}>{children}</LookupContext.Provider>;
}

/** Read the current network lookups; throws when used outside NetworkProvider. */
export function useLookup(): Lookup {
  const lookup = useContext(LookupContext);
  if (lookup === null) throw new Error("useLookup must be used inside NetworkProvider");
  return lookup;
}
