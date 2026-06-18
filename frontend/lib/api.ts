import "server-only";
import type {
  AppConfig,
  EvaluationResult,
  GeneratedEmail,
  PromptPreview,
  Report,
  Scenario,
} from "./types";

// Server-side base URL (compose network). Falls back to localhost for local dev.
const API_BASE = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => res.statusText);
    throw new Error(`API ${path} failed (${res.status}): ${detail}`);
  }
  return res.json() as Promise<T>;
}

export function getConfig() {
  return api<AppConfig>("/config");
}

export function getScenarios() {
  return api<Scenario[]>("/scenarios");
}

export async function getReport(): Promise<Report | null> {
  try {
    return await api<Report>("/report");
  } catch {
    return null;
  }
}

export async function getAnalysis(): Promise<string | null> {
  try {
    const { markdown } = await api<{ markdown: string }>("/report/analysis");
    return markdown;
  } catch {
    return null;
  }
}

export interface GenerateInput {
  intent: string;
  key_facts: string[];
  tone: string;
  strategy?: string;
}

export function generateEmail(
  input: GenerateInput,
): Promise<{ email: GeneratedEmail; strategy: string; latency_seconds: number }> {
  const { strategy, ...body } = input;
  const qs = strategy ? `?strategy=${encodeURIComponent(strategy)}` : "";
  return api(`/generate${qs}`, { method: "POST", body: JSON.stringify(body) });
}

export function promptPreview(input: GenerateInput): Promise<PromptPreview> {
  const { strategy, ...body } = input;
  const qs = strategy ? `?strategy=${encodeURIComponent(strategy)}` : "";
  return api<PromptPreview>(`/prompt-preview${qs}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function evaluateEmail(input: GenerateInput): Promise<EvaluationResult> {
  return api<EvaluationResult>("/evaluate", {
    method: "POST",
    body: JSON.stringify({
      request: { intent: input.intent, key_facts: input.key_facts, tone: input.tone },
      strategy: input.strategy,
    }),
  });
}
