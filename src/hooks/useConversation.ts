"use client";

import { useCallback, useRef, useState } from "react";
import type { AskResponse } from "@/lib/ai/schemas";
import { type ApiClientError, postAsk } from "@/lib/client/api";
import type { Network } from "@/lib/schemas";

/** One question and, once it arrives, its answer or the error that replaced it. */
export interface Turn {
  id: number;
  question: string;
  answer: AskResponse | null;
  error: ApiClientError | null;
}

/** Questions and answers about one network, oldest first; a failed turn can be asked again. */
export function useConversation(network: Network) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const nextId = useRef(0);

  const send = useCallback(
    async (id: number, question: string) => {
      const result = await postAsk({ network, question });
      setTurns((all) =>
        all.map((turn) =>
          turn.id !== id
            ? turn
            : {
                ...turn,
                answer: result.ok ? result.data : null,
                error: result.ok ? null : result.error,
              },
        ),
      );
    },
    [network],
  );

  const ask = useCallback(
    (question: string) => {
      nextId.current += 1;
      const id = nextId.current;
      setTurns((all) => [...all, { id, question, answer: null, error: null }]);
      void send(id, question);
    },
    [send],
  );

  const retry = useCallback(
    (turn: Turn) => {
      setTurns((all) => all.map((t) => (t.id === turn.id ? { ...t, error: null } : t)));
      void send(turn.id, turn.question);
    },
    [send],
  );

  const loading = turns.some((t) => t.answer === null && t.error === null);
  return { turns, ask, retry, loading };
}
