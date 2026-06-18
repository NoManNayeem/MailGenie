"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScoreBadge } from "@/components/score-badge";
import type { EvaluationResult } from "@/lib/types";

export function ScenarioResults({ results }: { results: EvaluationResult[] }) {
  const [open, setOpen] = useState<string | null>(null);

  const key = (r: EvaluationResult) => `${r.scenario_name}::${r.model}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Scenario Results</CardTitle>
        <CardDescription>
          Per-scenario scores. Click a row to expand the generated email, judge
          reasoning, and failure analysis.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>Scenario</TableHead>
              <TableHead>Model</TableHead>
              <TableHead>FFS</TableHead>
              <TableHead>TAS</TableHead>
              <TableHead>PCS</TableHead>
              <TableHead>DQS</TableHead>
              <TableHead>Overall</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((r) => {
              const k = key(r);
              const expanded = open === k;
              return (
                <Fragment key={k}>
                  <TableRow
                    className="cursor-pointer"
                    onClick={() => setOpen(expanded ? null : k)}
                  >
                    <TableCell>
                      {expanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{r.scenario_name}</TableCell>
                    <TableCell>
                      <code className="text-xs">{r.model.split(":").pop()}</code>
                    </TableCell>
                    <TableCell><ScoreBadge score={r.metrics.fact_fidelity.score} /></TableCell>
                    <TableCell><ScoreBadge score={r.metrics.tone_alignment.score} /></TableCell>
                    <TableCell><ScoreBadge score={r.metrics.professionalism.score} /></TableCell>
                    <TableCell><ScoreBadge score={r.metrics.deterministic_quality.score} /></TableCell>
                    <TableCell><ScoreBadge score={r.summary.overall_score} className="font-bold" /></TableCell>
                  </TableRow>
                  {expanded && (
                    <TableRow className="bg-[--color-muted]/30 hover:bg-[--color-muted]/30">
                      <TableCell colSpan={8} className="p-6">
                        <ExpandedDetail result={r} />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function ExpandedDetail({ result: r }: { result: EvaluationResult }) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-2">
        <h4 className="text-sm font-semibold">Generated email</h4>
        <div className="rounded-[--radius] border bg-[--color-card] p-4 text-sm">
          <p className="font-medium">{r.email.subject}</p>
          <p className="mt-2 whitespace-pre-wrap text-[--color-muted-foreground]">
            {r.email.body}
          </p>
          <p className="mt-2 italic">{r.email.call_to_action}</p>
        </div>
      </div>

      <div className="space-y-4">
        <Judge title="Fact Fidelity" score={r.metrics.fact_fidelity.score} reasoning={r.metrics.fact_fidelity.reasoning}>
          {r.metrics.fact_fidelity.missing_facts.length > 0 && (
            <Tags label="Missing" items={r.metrics.fact_fidelity.missing_facts} tone="danger" />
          )}
          {r.metrics.fact_fidelity.hallucinated_facts.length > 0 && (
            <Tags label="Hallucinated" items={r.metrics.fact_fidelity.hallucinated_facts} tone="danger" />
          )}
        </Judge>

        <Judge
          title={`Tone Alignment — detected: ${r.metrics.tone_alignment.detected_tone}`}
          score={r.metrics.tone_alignment.score}
          reasoning={r.metrics.tone_alignment.reasoning}
        />

        <Judge title="Professional Communication" score={r.metrics.professionalism.score} reasoning={r.metrics.professionalism.reasoning}>
          {r.metrics.professionalism.issues.length > 0 && (
            <Tags label="Issues" items={r.metrics.professionalism.issues} tone="warning" />
          )}
        </Judge>

        <Judge title="Deterministic Quality" score={r.metrics.deterministic_quality.score} reasoning="">
          <Tags label="Passed" items={r.metrics.deterministic_quality.checks_passed} tone="success" />
          {r.metrics.deterministic_quality.checks_failed.length > 0 && (
            <Tags label="Failed" items={r.metrics.deterministic_quality.checks_failed} tone="danger" />
          )}
        </Judge>
      </div>
    </div>
  );
}

function Judge({
  title,
  score,
  reasoning,
  children,
}: {
  title: string;
  score: number;
  reasoning: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-[--radius] border bg-[--color-card] p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{title}</span>
        <ScoreBadge score={score} />
      </div>
      {reasoning && (
        <p className="mt-1 text-xs text-[--color-muted-foreground]">{reasoning}</p>
      )}
      {children && <div className="mt-2 space-y-1">{children}</div>}
    </div>
  );
}

function Tags({
  label,
  items,
  tone,
}: {
  label: string;
  items: string[];
  tone: "danger" | "warning" | "success";
}) {
  const color = {
    danger: "border-[--color-danger] text-[--color-danger]",
    warning: "border-[--color-warning] text-[--color-warning]",
    success: "border-[--color-success] text-[--color-success]",
  }[tone];
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs">
      <span className="text-[--color-muted-foreground]">{label}:</span>
      {items.map((it, i) => (
        <span key={i} className={`rounded border px-1.5 py-0.5 ${color}`}>
          {it}
        </span>
      ))}
    </div>
  );
}
