"use client";

import { useMemo, useState, useTransition } from "react";
import { generateAction, promptPreviewAction } from "@/app/actions";
import type { GeneratedEmail, PromptPreview, Scenario } from "@/lib/types";
import { ChevronDown, PlusIcon, RefreshIcon, SparkleIcon } from "@/components/icons";

const TONES = ["Formal", "Warm", "Casual", "Urgent", "Empathetic", "Concise"];

type OutView = "output" | "prompt" | "reference";

export function Compose({ scenarios }: { scenarios: Scenario[] }) {
  const [sel, setSel] = useState(0);
  const [tone, setTone] = useState<string | null>(null);
  const [outView, setOutView] = useState<OutView>("output");
  const [email, setEmail] = useState<GeneratedEmail | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [preview, setPreview] = useState<PromptPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const scenario = scenarios[sel];
  const activeTone = tone ?? scenario?.tone ?? "Formal";

  // The displayed email: generated if present, else the scenario's reference as a baseline preview.
  const shown = email;

  const input = useMemo(
    () => ({
      intent: scenario?.intent ?? "",
      key_facts: scenario?.key_facts ?? [],
      tone: activeTone,
      strategy: "advanced",
    }),
    [scenario, activeTone],
  );

  function selectScenario(i: number) {
    setSel(i);
    setTone(null);
    setOutView("output");
    setEmail(null);
    setLatency(null);
    setPreview(null);
    setError(null);
  }

  function generate() {
    setError(null);
    setOutView("output");
    startTransition(async () => {
      const [g, p] = await Promise.all([
        generateAction(input),
        promptPreviewAction(input),
      ]);
      if (g.error) setError(g.error);
      if (g.email) {
        setEmail(g.email);
        setLatency(g.latency ?? null);
      }
      if (p.preview) setPreview(p.preview);
    });
  }

  return (
    <main style={{ maxWidth: 1280, margin: "0 auto", padding: "36px 32px 64px" }}>
      <div style={{ marginBottom: 28 }}>
        <h1 className="mg-fade" style={H1}>Compose an email</h1>
        <p style={{ margin: 0, fontSize: 15, color: "var(--color-grey-500)", maxWidth: 560, lineHeight: 1.5 }}>
          Give MailGenie an intent, the key facts, and a tone. It writes a send-ready email using a
          structured instruction prompt with explicit faithfulness, tone, and style rules.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "412px 1fr", gap: 24, alignItems: "start" }}>
        {/* ── INPUT CARD ── */}
        <section style={CARD}>
          <label style={LABEL}>Test scenario</label>
          <div style={{ position: "relative", marginBottom: 22 }}>
            <select
              value={String(sel)}
              onChange={(e) => selectScenario(Number(e.target.value))}
              style={SELECT}
            >
              {scenarios.map((sc, i) => (
                <option key={sc.name} value={String(i)}>
                  {i + 1}.  {sc.intent}
                </option>
              ))}
            </select>
            <ChevronDown
              style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "var(--color-grey-500)" }}
            />
          </div>

          <label style={STEP_LABEL}>
            <span style={STEP_NUM}>1</span>Intent
          </label>
          <div style={READONLY_FIELD}>{scenario?.intent}</div>

          <label style={STEP_LABEL}>
            <span style={STEP_NUM}>2</span>Key facts
          </label>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 22 }}>
            {scenario?.key_facts.map((fact, i) => (
              <div key={i} style={FACT_ROW}>
                <span style={FACT_DOT} />
                <span style={{ fontSize: 13.5, color: "var(--color-grey-700)", lineHeight: 1.45 }}>{fact}</span>
              </div>
            ))}
            <div style={ADD_FACT}>
              <PlusIcon />Add a fact
            </div>
          </div>

          <label style={STEP_LABEL}>
            <span style={STEP_NUM}>3</span>Tone
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 26 }}>
            {TONES.map((t) => {
              const on = t === activeTone;
              return (
                <button key={t} onClick={() => setTone(t)} style={on ? TONE_ON : TONE_OFF}>
                  {t}
                </button>
              );
            })}
          </div>

          <button onClick={generate} disabled={pending} style={GENERATE_BTN}>
            <SparkleIcon />
            {pending ? "Generating…" : "Generate email"}
          </button>
        </section>

        {/* ── OUTPUT CARD ── */}
        <section style={OUTPUT_CARD}>
          <div style={OUTPUT_HEADER}>
            <div style={SEGMENT}>
              <SegBtn label="Email" active={outView === "output"} onClick={() => setOutView("output")} />
              <SegBtn label="Prompt" active={outView === "prompt"} onClick={() => setOutView("prompt")} />
              <SegBtn label="Reference" active={outView === "reference"} onClick={() => setOutView("reference")} />
            </div>
            <button onClick={generate} disabled={pending} style={REGEN_BTN}>
              <RefreshIcon />Regenerate
            </button>
          </div>

          <div style={{ flex: 1, padding: "30px 34px" }}>
            {pending ? (
              <div style={SPINNER_WRAP}>
                <div className="mg-spin" style={SPINNER} />
                <p style={{ margin: 0, fontSize: 14, color: "var(--color-grey-500)", fontWeight: 500 }}>
                  Reasoning through facts and tone…
                </p>
              </div>
            ) : error ? (
              <div style={{ ...SPINNER_WRAP, color: "var(--color-red-500)" }}>
                <p style={{ margin: 0, fontSize: 14, maxWidth: 420, textAlign: "center" }}>{error}</p>
              </div>
            ) : outView === "output" ? (
              shown ? (
                <div className="mg-fade">
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <span style={KICKER}>Subject</span>
                    {latency != null && (
                      <span style={{ fontSize: 11.5, color: "var(--color-grey-400)" }}>· {latency.toFixed(2)}s</span>
                    )}
                  </div>
                  <h2 style={SUBJECT}>{shown.subject}</h2>
                  <div style={DIVIDER} />
                  <p style={BODY}>{shown.body}</p>
                  <p style={{ ...BODY, marginTop: 18, fontStyle: "italic", color: "var(--color-grey-600)" }}>
                    {shown.call_to_action}
                  </p>
                </div>
              ) : (
                <div style={SPINNER_WRAP}>
                  <p style={{ margin: 0, fontSize: 14, color: "var(--color-grey-500)", textAlign: "center", maxWidth: 360 }}>
                    Pick a scenario and hit <strong style={{ color: "var(--color-grey-700)" }}>Generate email</strong> to see a send-ready draft.
                  </p>
                </div>
              )
            ) : outView === "prompt" ? (
              <div className="mg-fade">
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18, flexWrap: "wrap" }}>
                  <span style={PILL_PURPLE}>Structured instruction prompt</span>
                  <span style={{ fontSize: 12.5, color: "var(--color-grey-500)" }}>
                    Variables filled live from the inputs on the left.
                  </span>
                </div>
                <pre style={PROMPT_BLOCK}>
                  {preview
                    ? `${preview.system_prompt}\n\n${preview.user_prompt}`
                    : "Generate once to see the exact prompt sent to the model."}
                </pre>
              </div>
            ) : (
              <div className="mg-fade">
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18, flexWrap: "wrap" }}>
                  <span style={PILL_GREY}>Human reference email</span>
                  <span style={{ fontSize: 12.5, color: "var(--color-grey-500)" }}>
                    The ideal output this scenario is scored against.
                  </span>
                </div>
                <p style={{ ...BODY, color: "var(--color-grey-600)" }}>{scenario?.reference_email}</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function SegBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "7px 16px",
        borderRadius: 9999,
        fontSize: 13,
        fontWeight: 600,
        cursor: "pointer",
        border: "none",
        transition: "all 150ms",
        background: active ? "#fff" : "transparent",
        color: active ? "var(--color-grey-900)" : "var(--color-grey-500)",
        boxShadow: active ? "var(--shadow-1)" : "none",
      }}
    >
      {label}
    </button>
  );
}

/* ── inline styles mirroring the design ── */
const H1: React.CSSProperties = {
  fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 34, letterSpacing: "-0.03em",
  margin: "0 0 6px", color: "var(--color-grey-900)",
};
const CARD: React.CSSProperties = {
  background: "#fff", border: "1px solid var(--color-grey-200)", borderRadius: 24, padding: 26,
  boxShadow: "var(--shadow-1)",
};
const LABEL: React.CSSProperties = {
  display: "block", fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase",
  color: "var(--color-grey-500)", marginBottom: 9,
};
const STEP_LABEL: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 7, fontSize: 12, fontWeight: 700, letterSpacing: "0.04em",
  textTransform: "uppercase", color: "var(--color-grey-500)", marginBottom: 9,
};
const STEP_NUM: React.CSSProperties = {
  display: "inline-flex", width: 18, height: 18, borderRadius: 5, background: "var(--color-purple-50)",
  color: "var(--color-purple-600)", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800,
};
const SELECT: React.CSSProperties = {
  width: "100%", padding: "12px 40px 12px 14px", borderRadius: 12, border: "1px solid var(--color-grey-200)",
  background: "var(--color-grey-50)", fontSize: 14, fontWeight: 500, color: "var(--color-grey-900)",
  cursor: "pointer", outline: "none",
};
const READONLY_FIELD: React.CSSProperties = {
  width: "100%", padding: "13px 14px", borderRadius: 12, border: "1px solid var(--color-grey-200)",
  background: "#fff", fontSize: 14, fontWeight: 500, color: "var(--color-grey-900)", marginBottom: 22, lineHeight: 1.4,
};
const FACT_ROW: React.CSSProperties = {
  display: "flex", alignItems: "flex-start", gap: 10, padding: "11px 13px", borderRadius: 11,
  border: "1px solid var(--color-grey-200)", background: "var(--color-grey-50)",
};
const FACT_DOT: React.CSSProperties = {
  flex: "none", marginTop: 6, width: 6, height: 6, borderRadius: 9999, background: "var(--color-purple-400)",
};
const ADD_FACT: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 8, padding: "10px 13px", borderRadius: 11,
  border: "1px dashed var(--color-grey-300)", color: "var(--color-grey-400)", fontSize: 13, fontWeight: 500,
  cursor: "not-allowed",
};
const TONE_BASE: React.CSSProperties = {
  padding: "8px 14px", borderRadius: 9999, fontSize: 13, fontWeight: 600, cursor: "pointer",
  transition: "all 150ms cubic-bezier(0.4,0,0.2,1)",
};
const TONE_ON: React.CSSProperties = {
  ...TONE_BASE, background: "var(--color-purple-500)", color: "#fff", border: "1px solid var(--color-purple-500)",
  boxShadow: "inset 0 1px 1px rgba(255,255,255,0.24),inset 0 -1px 2px rgba(0,0,0,0.18)",
};
const TONE_OFF: React.CSSProperties = {
  ...TONE_BASE, background: "#fff", color: "var(--color-grey-600)", border: "1px solid var(--color-grey-200)",
};
const GENERATE_BTN: React.CSSProperties = {
  width: "100%", padding: 15, border: "none", borderRadius: 12, background: "var(--color-purple-500)",
  color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center",
  justifyContent: "center", gap: 9,
  boxShadow: "inset 0 1px 1px rgba(255,255,255,0.22),inset 0 -1px 2px rgba(0,0,0,0.22),0 4px 14px rgba(99,91,255,0.3)",
  transition: "background 150ms",
};
const OUTPUT_CARD: React.CSSProperties = {
  background: "#fff", border: "1px solid var(--color-grey-200)", borderRadius: 24, boxShadow: "var(--shadow-1)",
  overflow: "hidden", minHeight: 560, display: "flex", flexDirection: "column",
};
const OUTPUT_HEADER: React.CSSProperties = {
  display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 22px",
  borderBottom: "1px solid var(--color-grey-200)",
};
const SEGMENT: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 4, background: "var(--color-grey-100)", borderRadius: 9999, padding: 4,
};
const REGEN_BTN: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 7, padding: "8px 14px", borderRadius: 10,
  border: "1px solid var(--color-grey-200)", background: "#fff", color: "var(--color-grey-700)",
  fontSize: 13, fontWeight: 600, cursor: "pointer",
};
const SPINNER_WRAP: React.CSSProperties = {
  height: "100%", minHeight: 420, display: "flex", flexDirection: "column", alignItems: "center",
  justifyContent: "center", gap: 18,
};
const SPINNER: React.CSSProperties = {
  width: 38, height: 38, borderRadius: 9999, border: "3px solid var(--color-grey-200)",
  borderTopColor: "var(--color-purple-500)",
};
const KICKER: React.CSSProperties = {
  fontSize: 11, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", color: "var(--color-grey-400)",
};
const SUBJECT: React.CSSProperties = {
  fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 22, letterSpacing: "-0.02em",
  margin: "0 0 22px", color: "var(--color-grey-900)", lineHeight: 1.25,
};
const DIVIDER: React.CSSProperties = { height: 1, background: "var(--color-grey-200)", marginBottom: 22 };
const BODY: React.CSSProperties = {
  whiteSpace: "pre-wrap", margin: 0, fontSize: 15, lineHeight: 1.7, color: "var(--color-grey-700)",
  fontFamily: "var(--font-secondary)",
};
const PILL_PURPLE: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 7, padding: "5px 12px", borderRadius: 9999,
  background: "var(--color-purple-50)", border: "1px solid var(--color-purple-200)", fontSize: 12, fontWeight: 700,
  color: "var(--color-purple-600)",
};
const PILL_GREY: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 7, padding: "5px 12px", borderRadius: 9999,
  background: "var(--color-grey-100)", border: "1px solid var(--color-grey-200)", fontSize: 12, fontWeight: 700,
  color: "var(--color-grey-600)",
};
const PROMPT_BLOCK: React.CSSProperties = {
  background: "var(--color-grey-900)", borderRadius: 16, padding: "22px 24px", fontFamily: "var(--font-mono)",
  fontSize: 12.5, lineHeight: 1.85, color: "#CDD5DF", whiteSpace: "pre-wrap", overflow: "auto", margin: 0,
};
