"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  generateAndEvaluateAction,
  type GenerateFormState,
} from "@/app/actions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScoreBadge } from "@/components/score-badge";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      className="w-full bg-[--color-accent] text-[--color-accent-foreground] hover:opacity-90"
    >
      {pending ? "Generating & evaluating…" : "Generate & evaluate"}
    </Button>
  );
}

export function GenerateForm({ models }: { models: string[] }) {
  const [state, action] = useActionState<GenerateFormState, FormData>(
    generateAndEvaluateAction,
    {},
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="lift">
        <CardHeader>
          <CardTitle>Generate an email</CardTitle>
          <CardDescription>
            Provide an intent, key facts (one per line), and a tone. The backend
            generates and scores the email with all four metrics.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={action} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Intent</label>
              <Input name="intent" placeholder="Follow up after a product demo" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Key facts (one per line)</label>
              <Textarea
                name="key_facts"
                rows={4}
                placeholder={"Demo was on Tuesday\nThey asked about SSO support\nOffer a 14-day trial"}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Tone</label>
                <Input name="tone" placeholder="formal" defaultValue="formal" required />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Model</label>
                <select
                  name="model"
                  className="flex h-10 w-full rounded-[--radius] border bg-transparent px-3 text-sm"
                >
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <SubmitButton />
            {state.error && (
              <p className="text-sm text-[--color-danger]">{state.error}</p>
            )}
          </form>
        </CardContent>
      </Card>

      <Card className="lift">
        <CardHeader>
          <CardTitle>Result</CardTitle>
          <CardDescription>Generated email and metric scores.</CardDescription>
        </CardHeader>
        <CardContent>
          {!state.result ? (
            <p className="text-sm text-[--color-muted-foreground]">
              Submit the form to see the generated email and scores.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Metric label="Overall" score={state.result.summary.overall_score} />
                <Metric label="FFS" score={state.result.metrics.fact_fidelity.score} />
                <Metric label="TAS" score={state.result.metrics.tone_alignment.score} />
                <Metric label="PCS" score={state.result.metrics.professionalism.score} />
                <Metric label="DQS" score={state.result.metrics.deterministic_quality.score} />
              </div>
              <div className="rounded-[--radius] border p-4 text-sm">
                <p className="font-medium">{state.result.email.subject}</p>
                <p className="mt-2 whitespace-pre-wrap text-[--color-muted-foreground]">
                  {state.result.email.body}
                </p>
                <p className="mt-2 italic">{state.result.email.call_to_action}</p>
              </div>
              <p className="text-xs text-[--color-muted-foreground]">
                {state.result.summary.recommendation} ·{" "}
                {state.result.latency_seconds.toFixed(2)}s · {state.result.model}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ label, score }: { label: string; score: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs text-[--color-muted-foreground]">{label}</span>
      <ScoreBadge score={score} />
    </div>
  );
}
