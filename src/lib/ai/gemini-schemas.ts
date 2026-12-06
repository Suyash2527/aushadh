import { Type, type Schema } from "@google/genai";

/** Gemini OpenAPI schema for brief structured output. */
export const BRIEF_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    headline: { type: Type.STRING },
    causes: { type: Type.ARRAY, items: { type: Type.STRING }, maxItems: "5" },
    affected: {
      type: Type.ARRAY,
      maxItems: "5",
      items: {
        type: Type.OBJECT,
        properties: {
          facilityId: { type: Type.STRING },
          medicineId: { type: Type.STRING },
          daysLeft: { type: Type.NUMBER, nullable: true },
        },
        required: ["facilityId", "medicineId", "daysLeft"],
      },
    },
    actions: {
      type: Type.ARRAY,
      maxItems: "5",
      items: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING },
          why: { type: Type.STRING },
          impact: { type: Type.STRING },
        },
        required: ["action", "why", "impact"],
      },
    },
  },
  required: ["headline", "causes", "affected", "actions"],
};

/** Gemini OpenAPI schema for ask structured output. */
export const ASK_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    answer: { type: Type.STRING },
    citedRowIds: { type: Type.ARRAY, items: { type: Type.STRING } },
    isAnswerable: { type: Type.BOOLEAN },
  },
  required: ["answer", "citedRowIds", "isAnswerable"],
};

/** Gemini OpenAPI schema for scenario explanation output. */
export const SCENARIO_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    keyChanges: { type: Type.ARRAY, items: { type: Type.STRING }, maxItems: "5" },
    recommendation: { type: Type.STRING },
  },
  required: ["summary", "keyChanges", "recommendation"],
};
