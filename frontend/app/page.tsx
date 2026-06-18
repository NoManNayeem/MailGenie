import { getConfig, getReport, getScenarios } from "@/lib/api";
import { AppShell } from "@/components/app-shell";
import type { MetricDefinition, Scenario } from "@/lib/types";

// Fallback metric definitions so the Evaluation page renders even if the backend is unreachable.
const FALLBACK_METRICS: MetricDefinition[] = [
  { tag: "Metric 01", name: "Fact Recall", focus: "Fact Recall · Specificity", method: "Automated · semantic match", logic: "Each required key fact is checked for presence in the output via semantic match. Score = facts covered ÷ facts required." },
  { tag: "Metric 02", name: "Tone Accuracy", focus: "Tone Adherence", method: "LLM-as-judge", logic: "A judge model rates how faithfully the email's register matches the requested tone on a 1–5 scale, normalized to 100." },
  { tag: "Metric 03", name: "Conciseness & Clarity", focus: "Conciseness · Fluency", method: "Script + readability", logic: "Penalizes filler and redundancy against an ideal length band; rewards clear, scannable structure and clean grammar." },
];

export default async function Page() {
  const [config, report, scenarios] = await Promise.all([
    getConfig().catch(() => null),
    getReport(),
    getScenarios().catch((): Scenario[] => []),
  ]);

  const metricDefs = config?.metric_definitions ?? FALLBACK_METRICS;
  const modelDisplay =
    config?.generation_model_info?.display ?? report?.generation_model_info?.display ?? "";

  return (
    <AppShell
      scenarios={scenarios}
      report={report}
      metricDefs={metricDefs}
      modelDisplay={modelDisplay}
    />
  );
}
