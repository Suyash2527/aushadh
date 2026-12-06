"use client";

import { useCallback, useState } from "react";
import type { ImportResponse } from "@/lib/ai/schemas";
import { type ApiClientError, postImportCsv } from "@/lib/client/api";

/** Outcome of the latest CSV import. */
export interface CsvImportState {
  loading: boolean;
  error: ApiClientError | null;
  result: ImportResponse | null;
  importText: (csvText: string) => Promise<ImportResponse | null>;
  retry: () => Promise<void>;
}

/** Send CSV text to postImportCsv, keeping row errors and the last text for retry. */
export function useCsvImport(onResult: (result: ImportResponse) => void): CsvImportState {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [result, setResult] = useState<ImportResponse | null>(null);
  const [lastText, setLastText] = useState<string | null>(null);

  const importText = useCallback(
    async (csvText: string) => {
      setLastText(csvText);
      setLoading(true);
      setError(null);
      const response = await postImportCsv(csvText);
      setLoading(false);
      if (!response.ok) {
        setError(response.error);
        return null;
      }
      setResult(response.data);
      onResult(response.data);
      return response.data;
    },
    [onResult],
  );

  const retry = useCallback(async () => {
    if (lastText !== null) await importText(lastText);
  }, [lastText, importText]);

  return { loading, error, result, importText, retry };
}

/** Read a chosen file as text; FileReader works in every browser and in the test DOM. */
export function readFileText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.readAsText(file);
  });
}
