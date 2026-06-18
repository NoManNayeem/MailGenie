"use server";

import { evaluateEmail } from "@/lib/api";
import type { EvaluationResult } from "@/lib/types";

export interface GenerateFormState {
  result?: EvaluationResult;
  error?: string;
}

export async function generateAndEvaluateAction(
  _prev: GenerateFormState,
  formData: FormData,
): Promise<GenerateFormState> {
  const intent = String(formData.get("intent") ?? "").trim();
  const tone = String(formData.get("tone") ?? "").trim();
  const factsRaw = String(formData.get("key_facts") ?? "");
  const model = String(formData.get("model") ?? "").trim() || undefined;

  const key_facts = factsRaw
    .split("\n")
    .map((f) => f.trim())
    .filter(Boolean);

  if (!intent || !tone || key_facts.length === 0) {
    return { error: "Intent, tone, and at least one key fact are required." };
  }

  try {
    const result = await evaluateEmail({ intent, tone, key_facts, model });
    return { result };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Generation failed." };
  }
}
