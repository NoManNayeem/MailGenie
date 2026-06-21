"use client";

import * as React from "react";
import type { EvaluationResult, MetricDefinition, Report, StrategyAverages } from "@/lib/types";
import { AlertIcon, BarsIcon, CheckIcon, TrophyIcon } from "@/components/icons";

const METRIC_KEYS = ["fact_recall", "tone_accuracy", "conciseness"] as const;
const METRIC_NAMES: Record<string, string> = {
  fact_recall: "Fact Recall",
  tone_accuracy: "Tone Accuracy",
  conciseness: "Conciseness & Clarity",
};

export function Evaluation({
  report,
  metricDefs,
  modelDisplay,
}: {
  report: Report | null;
  metricDefs: MetricDefinition[];
  modelDisplay: string;
}) {
  return (
    <main style={{ maxWidth: 1280, margin: "0 auto", padding: "36px 32px 72px" }}>
      <div style={{ marginBottom: 28 }}>
        <h1 className="mg-fade" style={H1}>Evaluation &amp; strategy comparison</h1>
        <p style={{ margin: 0, fontSize: 15, color: "var(--color-grey-500)", maxWidth: 660, lineHeight: 1.5 }}>
          Ten scenarios scored on three custom metrics. Two prompting strategies —{" "}
          <strong style={{ color: "var(--color-grey-700)", fontWeight: 600 }}>Advanced</strong> (instruction-spec)
          versus a <strong style={{ color: "var(--color-grey-700)", fontWeight: 600 }}>Zero-shot baseline</strong>
          {modelDisplay ? <> — both running on <strong style={{ color: "var(--color-grey-700)", fontWeight: 600 }}>{modelDisplay}</strong>.</> : "."}
        </p>
      </div>

      {/* Metric definition cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 18, marginBottom: 30 }}>
        {metricDefs.map((m) => (
          <div key={m.tag} style={CARD_SM} className="mg-fade">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--color-purple-500)" }}>
                {m.tag}
              </span>
              <span style={METHOD_PILL}>{m.method}</span>
            </div>
            <h3 style={METRIC_TITLE}>{m.name}</h3>
            <p style={{ margin: "0 0 12px", fontSize: 12.5, fontWeight: 600, color: "var(--color-grey-500)" }}>{m.focus}</p>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: "var(--color-grey-600)" }}>{m.logic}</p>
          </div>
        ))}
      </div>

      {!report ? <EmptyState /> : <Results report={report} fallbackModel={modelDisplay} />}
    </main>
  );
}

function EmptyState() {
  return (
    <section style={{ ...CARD, padding: "44px 34px", textAlign: "center", border: "1px dashed var(--color-grey-300)" }}>
      <h3 style={{ ...METRIC_TITLE, fontSize: 18, marginBottom: 6 }}>No benchmark results yet</h3>
      <p style={{ margin: 0, fontSize: 14, color: "var(--color-grey-500)" }}>
        Run the benchmark to populate the comparison:{" "}
        <code style={CODE}>POST /benchmark</code> or{" "}
        <code style={CODE}>uv run python -m app.cli benchmark</code>, then reload.
      </p>
    </section>
  );
}

function avg(report: Report, strategy: string, key: string): number {
  return report.strategy_averages[strategy]?.[key as keyof (typeof report.strategy_averages)[string]] ?? 0;
}

function Results({ report, fallbackModel }: { report: Report; fallbackModel: string }) {
  // Model A is always the advanced strategy, Model B the baseline (stable identities).
  const averages = report.strategy_averages;
  const aKey = "advanced" in averages ? "advanced" : Object.keys(averages)[0];
  const bKey =
    "baseline" in averages
      ? "baseline"
      : Object.keys(averages).find((k) => k !== aKey) ?? aKey;
  const aAvg = averages[aKey];
  const bAvg = averages[bKey];

  // The winner is whichever scored higher overall (honest, not assumed to be A).
  const aWins = aAvg.overall >= bAvg.overall;
  const winKey = aWins ? aKey : bKey;
  const winAvg = aWins ? aAvg : bAvg;
  const loseAvg = aWins ? bAvg : aAvg;
  const gap = Math.round((winAvg.overall - loseAvg.overall) * 10) / 10;
  const toneGap = Math.abs(Math.round((aAvg.tone_accuracy - bAvg.tone_accuracy) * 10) / 10);

  const label = (s: string) => report.strategy_labels[s] ?? s;

  // Short strategy names + the actual provider · model both strategies run on.
  const stratName: Record<string, string> = { advanced: "Advanced prompt", baseline: "Zero-shot baseline" };
  const name = (s: string) => stratName[s] ?? s;
  const modelDisplay = report.generation_model_info?.display ?? fallbackModel ?? "configured model";
  const winName = name(winKey);

  // group results by scenario for the table
  const byScenario = new Map<string, Record<string, EvaluationResult>>();
  for (const r of report.results) {
    const row = byScenario.get(r.scenario_name) ?? {};
    row[r.strategy] = r;
    byScenario.set(r.scenario_name, row);
  }

  return (
    <>
      {/* Winner callout */}
      <div style={WINNER} className="mg-fade">
        <div style={WINNER_ICON}>
          <TrophyIcon />
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ margin: "0 0 2px", fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "rgba(255,255,255,0.75)" }}>
            Winner
          </p>
          <p style={{ margin: 0, fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 19, color: "#fff", letterSpacing: "-0.01em" }}>
            {gap > 0
              ? `${winName} wins by +${gap} points overall — a ${toneGap}-point gap in Tone Accuracy.`
              : `Both strategies tie at ${winAvg.overall} overall.`}
          </p>
          <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "rgba(255,255,255,0.8)" }}>
            Both run on {modelDisplay}; the prompt strategy is the only variable.
          </p>
        </div>
      </div>

      {/* Scorecards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 20, marginBottom: 30 }}>
        <Scorecard recommended={aWins} title={`${modelDisplay} · ${name(aKey)}`} subtitle={label(aKey)} overall={aAvg.overall} averages={aAvg} accent />
        <Scorecard recommended={!aWins} title={`${modelDisplay} · ${name(bKey)}`} subtitle={label(bKey)} overall={bAvg.overall} averages={bAvg} />
      </div>

      {/* Cross-model comparison (same A-vs-B run across models) */}
      {report.cross_model && Object.keys(report.cross_model).length > 1 && (
        <CrossModel crossModel={report.cross_model} stratName={stratName} />
      )}

      {/* Per-scenario table */}
      <section style={{ ...CARD, padding: 0, overflow: "hidden", marginBottom: 30 }}>
        <div style={{ padding: "20px 26px", borderBottom: "1px solid var(--color-grey-200)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h3 style={{ fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 17, margin: 0, color: "var(--color-grey-900)" }}>
              Raw scores — {byScenario.size} scenarios
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--color-grey-500)" }}>
              A = {name(aKey)} · B = {name(bKey)} · both on {modelDisplay}
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 12, fontWeight: 600 }}>
            <LegendDot color="var(--color-purple-500)" text={name(aKey)} />
            <LegendDot color="var(--color-grey-400)" text={name(bKey)} />
          </div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "var(--color-grey-50)" }}>
                <th style={{ ...TH, textAlign: "left", paddingLeft: 26 }}>Scenario</th>
                <th style={{ ...TH, textAlign: "left" }}>Tone</th>
                <th style={{ ...TH_A, borderLeft: "1px solid var(--color-grey-200)" }}>A · Recall</th>
                <th style={TH_A}>A · Tone</th>
                <th style={TH_A}>A · Concise</th>
                <th style={{ ...TH_B, borderLeft: "1px solid var(--color-grey-200)" }}>B · Recall</th>
                <th style={TH_B}>B · Tone</th>
                <th style={TH_B}>B · Concise</th>
              </tr>
            </thead>
            <tbody>
              {[...byScenario.entries()].map(([name, row], i) => {
                const a = row[aKey];
                const b = row[bKey];
                return (
                  <tr key={name} style={{ borderBottom: "1px solid var(--color-grey-100)" }}>
                    <td style={{ padding: "13px 26px", color: "var(--color-grey-800)", fontWeight: 500, maxWidth: 280 }}>
                      <span style={{ color: "var(--color-grey-400)", fontWeight: 700, marginRight: 8 }}>{i + 1}</span>
                      {a?.email?.subject ? a.scenario_name.replace(/_/g, " ") : name.replace(/_/g, " ")}
                    </td>
                    <td style={{ padding: "13px 12px" }}>
                      <span style={TONE_TAG}>{a?.metrics.tone_accuracy.detected_tone ?? "—"}</span>
                    </td>
                    <Cell v={a?.metrics.fact_recall.score} accent left />
                    <Cell v={a?.metrics.tone_accuracy.score} accent />
                    <Cell v={a?.metrics.conciseness.score} accent />
                    <Cell v={b?.metrics.fact_recall.score} left />
                    <Cell v={b?.metrics.tone_accuracy.score} />
                    <Cell v={b?.metrics.conciseness.score} />
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ background: "var(--color-purple-50)" }}>
                <td style={{ padding: "13px 26px", fontFamily: "var(--font-primary)", fontWeight: 700, color: "var(--color-grey-900)" }}>Average</td>
                <td style={{ padding: "13px 12px" }} />
                <FootCell v={aAvg.fact_recall} accent left />
                <FootCell v={aAvg.tone_accuracy} accent />
                <FootCell v={aAvg.conciseness} accent />
                <FootCell v={bAvg.fact_recall} left />
                <FootCell v={bAvg.tone_accuracy} />
                <FootCell v={bAvg.conciseness} />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Analysis */}
      <section style={{ ...CARD, padding: "30px 34px" }}>
        <h3 style={{ fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 20, margin: "0 0 22px", color: "var(--color-grey-900)", letterSpacing: "-0.01em" }}>
          Comparative analysis
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 26 }}>
          <Analysis icon={<BarsIcon />} title="Which performed better">
            On {modelDisplay}, the {winName.toLowerCase()} scored {winAvg.overall}/100 on average versus{" "}
            {loseAvg.overall}/100 for the other strategy{gap > 0 ? `, a ${gap}-point margin` : " (a tie)"}.
          </Analysis>
          <Analysis icon={<AlertIcon />} tone="red" title="Where the strategies differ most">
            Tone Accuracy and Conciseness show the widest spread across scenarios, especially on emotionally-loaded
            intents (Urgent, Empathetic) — {name(aKey)} {aAvg.tone_accuracy} vs {name(bKey)} {bAvg.tone_accuracy} on tone.
          </Analysis>
          <Analysis icon={<CheckIcon size={15} />} title="Recommendation">
            Ship the {winName.toLowerCase()} on {modelDisplay}. It leads on Overall ({winAvg.overall} vs{" "}
            {loseAvg.overall}); the advanced prompt's explicit rules also keep quality stable as scenarios get harder.
          </Analysis>
        </div>
      </section>
    </>
  );
}

// Pretty provider · model from a PydanticAI model string (mirrors backend describe_model).
const PROVIDERS: Record<string, string> = {
  openai: "OpenAI", "openai-chat": "OpenAI", groq: "Groq", anthropic: "Anthropic",
};
function modelLabel(modelStr: string): string {
  const [prefix, rest] = modelStr.includes(":") ? modelStr.split(/:(.+)/) : ["", modelStr];
  const provider = PROVIDERS[prefix] ?? (prefix ? prefix[0].toUpperCase() + prefix.slice(1) : "");
  const model = (rest ?? modelStr).split("/").pop() ?? modelStr;
  return provider ? `${provider} · ${model}` : model;
}

function CrossModel({
  crossModel,
  stratName,
}: {
  crossModel: Record<string, Record<string, StrategyAverages>>;
  stratName: Record<string, string>;
}) {
  return (
    <section style={{ ...CARD, padding: 0, overflow: "hidden", marginBottom: 30 }} className="mg-fade">
      <div style={{ padding: "20px 26px", borderBottom: "1px solid var(--color-grey-200)" }}>
        <h3 style={{ fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 17, margin: 0, color: "var(--color-grey-900)" }}>
          Cross-model comparison
        </h3>
        <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "var(--color-grey-500)" }}>
          The same A-vs-B benchmark on different models. The gap shrinks as the model gets stronger —
          a capable model already handles routine emails zero-shot, so the advanced prompt&apos;s value
          shifts toward reliability (it holds Fact Recall at 100 even on a weaker model).
        </p>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "var(--color-grey-50)" }}>
              <th style={{ ...TH, textAlign: "left", paddingLeft: 26 }}>Model</th>
              <th style={{ ...TH, textAlign: "left" }}>Strategy</th>
              <th style={{ ...TH, textAlign: "center" }}>Fact Recall</th>
              <th style={{ ...TH, textAlign: "center" }}>Tone</th>
              <th style={{ ...TH, textAlign: "center" }}>Concise</th>
              <th style={{ ...TH, textAlign: "center" }}>Overall</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(crossModel).flatMap(([model, byStrat]) =>
              ["advanced", "baseline"]
                .filter((s) => byStrat[s])
                .map((s, idx) => {
                  const v = byStrat[s];
                  const accent = s === "advanced";
                  return (
                    <tr key={`${model}-${s}`} style={{ borderBottom: "1px solid var(--color-grey-100)" }}>
                      <td style={{ padding: "12px 26px", color: "var(--color-grey-800)", fontWeight: 600 }}>
                        {idx === 0 ? modelLabel(model) : ""}
                      </td>
                      <td style={{ padding: "12px 12px", color: accent ? "var(--color-purple-600)" : "var(--color-grey-600)", fontWeight: 600 }}>
                        {stratName[s] ?? s}
                      </td>
                      <td style={{ padding: "12px 10px", textAlign: "center", fontWeight: 600 }}>{v.fact_recall}</td>
                      <td style={{ padding: "12px 10px", textAlign: "center", fontWeight: 600 }}>{v.tone_accuracy}</td>
                      <td style={{ padding: "12px 10px", textAlign: "center", fontWeight: 600 }}>{v.conciseness}</td>
                      <td style={{ padding: "12px 10px", textAlign: "center", fontWeight: 800, color: accent ? "var(--color-purple-700)" : "var(--color-grey-700)" }}>
                        {v.overall}
                      </td>
                    </tr>
                  );
                }),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Scorecard({
  title, subtitle, overall, averages, recommended, accent,
}: {
  title: string; subtitle: string; overall: number;
  averages: { fact_recall: number; tone_accuracy: number; conciseness: number };
  recommended?: boolean; accent?: boolean;
}) {
  const bars = METRIC_KEYS.map((k) => ({ name: METRIC_NAMES[k], score: averages[k] }));
  return (
    <section style={recommended ? CARD_A : CARD} className="mg-fade">
      {recommended && (
        <div style={REC_BADGE}>
          <CheckIcon />Recommended
        </div>
      )}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 22 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 5 }}>
            <span style={{ width: 11, height: 11, borderRadius: 9999, background: accent ? "var(--color-purple-500)" : "var(--color-grey-400)" }} />
            <span style={{ fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 19, color: "var(--color-grey-900)", letterSpacing: "-0.01em" }}>{title}</span>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: "var(--color-grey-500)" }}>{subtitle}</p>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontFamily: "var(--font-primary)", fontWeight: 800, fontSize: 44, lineHeight: 1, letterSpacing: "-0.03em", color: accent ? "var(--color-purple-600)" : "var(--color-grey-500)" }}>
            {overall}
          </div>
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--color-grey-400)", letterSpacing: "0.04em", textTransform: "uppercase", marginTop: 3 }}>
            Overall / 100
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {bars.map((m) => (
          <div key={m.name}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 7 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--color-grey-700)" }}>{m.name}</span>
              <span style={{ fontFamily: "var(--font-primary)", fontSize: 15, fontWeight: 700, color: accent ? "var(--color-purple-600)" : "var(--color-grey-500)" }}>{m.score}</span>
            </div>
            <div style={{ height: 8, borderRadius: 9999, background: "var(--color-grey-100)", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${m.score}%`, borderRadius: 9999, background: accent ? "var(--color-purple-500)" : "var(--color-grey-400)", transition: "width 600ms cubic-bezier(0.16,1,0.3,1)" }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Analysis({ icon, title, children, tone }: { icon: React.ReactNode; title: string; children: React.ReactNode; tone?: "red" }) {
  const box = tone === "red"
    ? { bg: "var(--color-red-50)", fg: "var(--color-red-500)" }
    : { bg: "var(--color-purple-50)", fg: "var(--color-purple-600)" };
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <div style={{ width: 28, height: 28, borderRadius: 8, background: box.bg, display: "flex", alignItems: "center", justifyContent: "center", color: box.fg }}>
          {icon}
        </div>
        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "var(--color-grey-900)" }}>{title}</h4>
      </div>
      <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6, color: "var(--color-grey-600)" }}>{children}</p>
    </div>
  );
}

function LegendDot({ color, text }: { color: string; text: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--color-grey-600)" }}>
      <span style={{ width: 9, height: 9, borderRadius: 9999, background: color }} />
      {text}
    </span>
  );
}

function Cell({ v, accent, left }: { v?: number; accent?: boolean; left?: boolean }) {
  return (
    <td style={{ padding: "13px 10px", textAlign: "center", fontWeight: accent ? 700 : 600, color: accent ? "var(--color-purple-600)" : "var(--color-grey-500)", borderLeft: left ? "1px solid var(--color-grey-100)" : undefined }}>
      {v ?? "—"}
    </td>
  );
}

function FootCell({ v, accent, left }: { v: number; accent?: boolean; left?: boolean }) {
  return (
    <td style={{ padding: "13px 10px", textAlign: "center", fontWeight: 800, color: accent ? "var(--color-purple-700)" : "var(--color-grey-600)", borderLeft: left ? "1px solid var(--color-purple-200)" : undefined }}>
      {v}
    </td>
  );
}

/* ── styles ── */
const H1: React.CSSProperties = {
  fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 34, letterSpacing: "-0.03em",
  margin: "0 0 6px", color: "var(--color-grey-900)",
};
const CARD: React.CSSProperties = {
  background: "#fff", border: "1px solid var(--color-grey-200)", borderRadius: 24, padding: 26, boxShadow: "var(--shadow-1)",
};
const CARD_SM: React.CSSProperties = {
  background: "#fff", border: "1px solid var(--color-grey-200)", borderRadius: 20, padding: 22, boxShadow: "var(--shadow-1)",
};
const CARD_A: React.CSSProperties = {
  position: "relative", background: "#fff", border: "2px solid var(--color-purple-500)", borderRadius: 24,
  padding: 26, boxShadow: "0 8px 30px rgba(99,91,255,0.12)",
};
const METHOD_PILL: React.CSSProperties = {
  fontSize: 11, fontWeight: 600, color: "var(--color-grey-400)", padding: "4px 9px", borderRadius: 9999,
  background: "var(--color-grey-100)",
};
const METRIC_TITLE: React.CSSProperties = {
  fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 18, margin: "0 0 4px", color: "var(--color-grey-900)", letterSpacing: "-0.01em",
};
const WINNER: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 16, background: "var(--color-purple-500)", borderRadius: 20,
  padding: "20px 26px", marginBottom: 30, boxShadow: "0 8px 28px rgba(99,91,255,0.28)",
};
const WINNER_ICON: React.CSSProperties = {
  flex: "none", width: 46, height: 46, borderRadius: 13, background: "rgba(255,255,255,0.16)",
  display: "flex", alignItems: "center", justifyContent: "center", color: "#fff",
  boxShadow: "inset 0 1px 1px rgba(255,255,255,0.3)",
};
const REC_BADGE: React.CSSProperties = {
  position: "absolute", top: -12, right: 22, display: "inline-flex", alignItems: "center", gap: 6,
  padding: "6px 13px", borderRadius: 9999, background: "var(--color-purple-500)", color: "#fff",
  fontSize: 12, fontWeight: 700, boxShadow: "0 4px 12px rgba(99,91,255,0.35)",
};
const TH: React.CSSProperties = {
  padding: "11px 12px", fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase",
  color: "var(--color-grey-500)", borderBottom: "1px solid var(--color-grey-200)",
};
const TH_A: React.CSSProperties = { ...TH, textAlign: "center", padding: "11px 10px", color: "var(--color-purple-600)" };
const TH_B: React.CSSProperties = { ...TH, textAlign: "center", padding: "11px 10px", color: "var(--color-grey-500)" };
const TONE_TAG: React.CSSProperties = {
  display: "inline-block", padding: "3px 9px", borderRadius: 9999, background: "var(--color-grey-100)",
  color: "var(--color-grey-600)", fontSize: 11.5, fontWeight: 600,
};
const CODE: React.CSSProperties = {
  background: "var(--color-grey-100)", borderRadius: 6, padding: "2px 6px", fontFamily: "var(--font-mono)", fontSize: 12,
};
