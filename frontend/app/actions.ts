"use server";

import { generateEmail, promptPreview } from "@/lib/api";
import type { GeneratedEmail, PromptPreview } from "@/lib/types";

export interface ComposeInput {
  intent: string;
  key_facts: string[];
  tone: string;
  strategy?: string;
}

export interface GenerateActionResult {
  email?: GeneratedEmail;
  latency?: number;
  error?: string;
}

export async function generateAction(input: ComposeInput): Promise<GenerateActionResult> {
  if (!input.intent || !input.tone || input.key_facts.length === 0) {
    return { error: "Intent, tone, and at least one key fact are required." };
  }
  try {
    const { email, latency_seconds } = await generateEmail(input);
    return { email, latency: latency_seconds };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Generation failed." };
  }
}

export async function promptPreviewAction(
  input: ComposeInput,
): Promise<{ preview?: PromptPreview; error?: string }> {
  try {
    return { preview: await promptPreview(input) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Prompt preview failed." };
  }
}
