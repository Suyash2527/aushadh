"use client";

import { type FormEvent, useRef, useState } from "react";
import { type Turn, useConversation } from "@/hooks/useConversation";
import type { Network, NetworkAnalysis } from "@/lib/schemas";
import { SourceBadge } from "../shared/Chips";
import { ErrorAlert } from "../shared/ErrorAlert";
import { useLookup } from "../shared/NetworkContext";
import shared from "../shared/shared.module.css";
import styles from "./ask.module.css";
import { suggestedQuestions } from "./suggested-questions";

/** One exchange: the question, then the answer with its source, or an error with retry. */
function Exchange({ turn, onRetry }: { turn: Turn; onRetry: (turn: Turn) => void }) {
  return (
    <li className={styles.turn}>
      <p className={styles.question}>
        <span className={styles.speaker}>You</span> {turn.question}
      </p>
      {turn.answer !== null && (
        <div className={styles.reply}>
          <p className={styles.answer}>{turn.answer.answer}</p>
          <SourceBadge source={turn.answer.source} />
          {!turn.answer.isAnswerable && (
            <p className={styles.muted}>The network data does not answer this fully.</p>
          )}
        </div>
      )}
      {turn.error !== null && (
        <ErrorAlert error={turn.error} onRetry={() => onRetry(turn)} what="Question" />
      )}
      {turn.answer === null && turn.error === null && (
        <p className={styles.muted}>Checking the ledger…</p>
      )}
    </li>
  );
}

/** Three suggested questions; picking one fills the question box for editing. */
function SuggestedChips(props: { analysis: NetworkAnalysis; onPick: (text: string) => void }) {
  const lookup = useLookup();
  return (
    <ul className={styles.chips} aria-label="Suggested questions">
      {suggestedQuestions(props.analysis, lookup).map((text) => (
        <li key={text}>
          <button type="button" className={styles.chip} onClick={() => props.onPick(text)}>
            {text}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Ask free-text questions; suggested chips fill the box, answers build a conversation. */
export function AskBox({ network, analysis }: { network: Network; analysis: NetworkAnalysis }) {
  const [question, setQuestion] = useState("");
  const input = useRef<HTMLInputElement | null>(null);
  const chat = useConversation(network);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = question.trim();
    if (trimmed === "") return;
    chat.ask(trimmed);
    setQuestion("");
  };
  const fill = (text: string) => {
    setQuestion(text);
    input.current?.focus();
  };

  return (
    <div className={styles.panel} aria-busy={chat.loading}>
      <h3 className={styles.subhead}>Ask the ledger</h3>
      <SuggestedChips analysis={analysis} onPick={fill} />
      <form className={styles.form} onSubmit={submit}>
        <label className={`${styles.field} ${styles.grow}`}>
          Question
          <input
            ref={input}
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={500}
          />
        </label>
        <button type="submit" className={shared.primary}>
          Ask
        </button>
      </form>
      {chat.turns.length > 0 && (
        <ol className={styles.conversation} aria-label="Conversation" aria-live="polite">
          {chat.turns.map((turn) => (
            <Exchange key={turn.id} turn={turn} onRetry={chat.retry} />
          ))}
        </ol>
      )}
    </div>
  );
}
