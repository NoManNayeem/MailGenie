import { getConfig, getReport, getAnalysis } from "@/lib/api";
import { Leaderboard } from "@/components/leaderboard";
import { ScenarioResults } from "@/components/scenario-results";
import { GenerateForm } from "@/components/generate-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function SectionTitle({
  eyebrow,
  title,
  desc,
}: {
  eyebrow: string;
  title: string;
  desc?: string;
}) {
  return (
    <div className="mb-5">
      <span className="text-xs font-semibold uppercase tracking-wider text-[--color-accent]">
        {eyebrow}
      </span>
      <h2 className="mt-1 text-xl font-bold tracking-tight">{title}</h2>
      {desc && <p className="mt-1 text-sm text-[--color-muted-foreground]">{desc}</p>}
    </div>
  );
}

export default async function DashboardPage() {
  // Read-heavy data fetched server-side directly from FastAPI (no CORS, URL stays private).
  const [config, report, analysis] = await Promise.all([
    getConfig().catch(() => null),
    getReport(),
    getAnalysis(),
  ]);

  const models = config?.candidate_models ?? [];

  return (
    <main className="space-y-16">
      {/* Hero */}
      <section className="text-center">
        <Badge className="border-[--color-accent] bg-[--color-accent-soft] text-[--color-accent]">
          PydanticAI · pydantic-evals · Next.js 16
        </Badge>
        <h2 className="mx-auto mt-4 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          Generate professional emails.
          <br />
          <span className="text-[--color-accent]">Evaluate</span> them like a pro.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm text-[--color-muted-foreground]">
          Turn an intent, a few facts, and a tone into a polished email — then score it
          with four custom metrics and benchmark models head-to-head.
        </p>
        {config && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-[--color-muted-foreground]">Judge:</span>
            <code className="rounded bg-[--color-muted] px-2 py-1">{config.judge_model}</code>
            <span className="text-[--color-muted-foreground]">Candidates:</span>
            {config.candidate_models.map((m) => (
              <code key={m} className="rounded bg-[--color-muted] px-2 py-1">{m}</code>
            ))}
          </div>
        )}
      </section>

      {/* Generate */}
      <section id="generate" className="scroll-mt-24">
        <SectionTitle
          eyebrow="Try it live"
          title="Generate & evaluate an email"
          desc="Submit an intent, key facts, and tone. The backend generates the email and scores it across all four metrics in real time."
        />
        <GenerateForm models={models} />
      </section>

      {/* Metrics */}
      {config && (
        <section id="metrics" className="scroll-mt-24">
          <SectionTitle
            eyebrow="How scoring works"
            title="Four custom metrics"
            desc="Three LLM-as-judge metrics plus one deterministic check. Overall = 0.40·FFS + 0.30·TAS + 0.20·PCS + 0.10·DQS."
          />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {Object.entries(config.metric_definitions).map(([name, def]) => (
              <Card key={name} className="lift">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge className="border-[--color-accent] text-[--color-accent]">
                      {def.weight}
                    </Badge>
                    <span className="text-xs text-[--color-muted-foreground]">{def.type}</span>
                  </div>
                  <CardTitle className="mt-2 text-sm">{name}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs leading-relaxed text-[--color-muted-foreground]">
                  {def.logic}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Benchmark */}
      <section id="benchmark" className="scroll-mt-24">
        <SectionTitle
          eyebrow="Model comparison"
          title="Benchmark leaderboard"
          desc="Every model is scored on the same 10 scenarios with the same metrics and judge."
        />
        {!report ? (
          <Card className="border-dashed">
            <CardHeader>
              <CardTitle>No benchmark yet</CardTitle>
              <CardDescription>
                Run the benchmark to populate the leaderboard and scenario results:
                <code className="mx-1 rounded bg-[--color-muted] px-1.5 py-0.5">POST /benchmark</code>
                or
                <code className="ml-1 rounded bg-[--color-muted] px-1.5 py-0.5">uv run python -m app.cli benchmark</code>.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="space-y-8">
            <Leaderboard averages={report.model_averages} />
            <ScenarioResults results={report.results} />
          </div>
        )}
      </section>

      {/* Analysis */}
      {analysis && (
        <section id="analysis" className="scroll-mt-24">
          <SectionTitle
            eyebrow="The verdict"
            title="Comparative analysis"
            desc="Auto-generated summary: which model won, the loser's biggest failure mode, and the production recommendation."
          />
          <Card>
            <CardContent className="pt-6">
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{analysis}</pre>
            </CardContent>
          </Card>
        </section>
      )}

      <footer className="border-t pt-6 text-center text-xs text-[--color-muted-foreground]">
        <span className="font-semibold text-[--color-foreground]">Mail<span className="text-[--color-accent]">Genie</span></span>
        {" · "}PydanticAI + pydantic-evals · FastAPI · Next.js 16 · shadcn
      </footer>
    </main>
  );
}
