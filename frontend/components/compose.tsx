"use client";

import { useState, useTransition } from "react";
import { generateAction, promptPreviewAction } from "@/app/actions";
import type { GeneratedEmail, PromptPreview, Scenario } from "@/lib/types";
import {
  ChevronDown,
  CopyIcon,
  CheckIcon,
  PlusIcon,
  RefreshIcon,
  SparkleIcon,
  XIcon,
} from "@/components/icons";

const TONES = ["Formal", "Warm", "Casual", "Urgent", "Empathetic", "Concise"];
const CUSTOM = -1; // scenario index sentinel for hand-written input

type OutView = "output" | "prompt" | "reference";

export function Compose({ scenarios }: { scenarios: Scenario[] }) {
  const [sel, setSel] = useState(0);
  const [outView, setOutView] = useState<OutView>("output");
  const [email, setEmail] = useState<GeneratedEmail | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [preview, setPreview] = useState<PromptPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Editable inputs (seeded from the first scenario; fully user-editable).
  const first = scenarios[0];
  const [intent, setIntent] = useState(first?.intent ?? "");
  const [facts, setFacts] = useState<string[]>(first?.key_facts ?? [""]);
  const [tone, setTone] = useState(first?.tone ?? "Formal");
  const [draftFact, setDraftFact] = useState("");

  const reference = sel >= 0 ? scenarios[sel]?.reference_email : null;
  const shown = email;

  function loadScenario(i: number) {
    setSel(i);
    setOutView("output");
    setEmail(null);
    setLatency(null);
    setPreview(null);
    setError(null);
    if (i >= 0) {
      const s = scenarios[i];
      setIntent(s.intent);
      setFacts([...s.key_facts]);
      setTone(s.tone);
    }
  }

  // Any manual edit detaches from the preset → "Custom".
  function markCustom() {
    if (sel !== CUSTOM) setSel(CUSTOM);
  }
  function editFact(i: number, value: string) {
    setFacts((f) => f.map((x, j) => (j === i ? value : x)));
    markCustom();
  }
  function removeFact(i: number) {
    setFacts((f) => f.filter((_, j) => j !== i));
    markCustom();
  }
  function addFact() {
    const v = draftFact.trim();
    if (!v) return;
    setFacts((f) => [...f, v]);
    setDraftFact("");
    markCustom();
  }

  function generate() {
    const cleanFacts = facts.map((f) => f.trim()).filter(Boolean);
    if (!intent.trim() || cleanFacts.length === 0) {
      setError("Add an intent and at least one key fact.");
      return;
    }
    const input = { intent: intent.trim(), key_facts: cleanFacts, tone, strategy: "advanced" };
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
          Pick a sample scenario or write your own. Give MailGenie an intent, the key facts, and a
          tone, and it writes a send-ready email using a structured instruction prompt.
        </p>
      </div>

      <div style={GRID}>
        {/* ── INPUT CARD ── */}
        <section style={CARD}>
          <label style={LABEL}>Scenario</label>
          <div style={{ position: "relative", marginBottom: 22 }}>
            <select
              value={String(sel)}
              onChange={(e) => loadScenario(Number(e.target.value))}
              style={SELECT}
            >
              <option value={String(CUSTOM)}>✎  Custom (write your own)</option>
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
          <textarea
            value={intent}
            onChange={(e) => { setIntent(e.target.value); markCustom(); }}
            placeholder="e.g. Follow up after a discovery meeting and lock next steps"
            rows={2}
            style={INPUT_FIELD}
          />

          <label style={STEP_LABEL}>
            <span style={STEP_NUM}>2</span>Key facts
          </label>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
            {facts.map((fact, i) => (
              <div key={i} style={FACT_ROW}>
                <span style={FACT_DOT} />
                <input
                  value={fact}
                  onChange={(e) => editFact(i, e.target.value)}
                  placeholder="A fact that must appear…"
                  style={FACT_INPUT}
                />
                <button
                  onClick={() => removeFact(i)}
                  aria-label="Remove fact"
                  style={FACT_REMOVE}
                >
                  <XIcon size={13} />
                </button>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8 }}>
              <input
                value={draftFact}
                onChange={(e) => setDraftFact(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addFact(); } }}
                placeholder="Add a fact and press Enter"
                style={{ ...FACT_INPUT, padding: "10px 13px", border: "1px dashed var(--color-grey-300)", borderRadius: 11, background: "var(--color-grey-50)" }}
              />
              <button onClick={addFact} aria-label="Add fact" style={ADD_BTN}>
                <PlusIcon size={16} />
              </button>
            </div>
          </div>

          <label style={{ ...STEP_LABEL, marginTop: 16 }}>
            <span style={STEP_NUM}>3</span>Tone
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 26 }}>
            {TONES.map((t) => {
              const on = t === tone;
              return (
                <button key={t} onClick={() => { setTone(t); markCustom(); }} style={on ? TONE_ON : TONE_OFF}>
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
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={KICKER}>Subject</span>
                      {latency != null && (
                        <span style={{ fontSize: 11.5, color: "var(--color-grey-400)" }}>· {latency.toFixed(2)}s</span>
                      )}
                    </div>
                    <CopyButton
                      label="Copy email"
                      text={`Subject: ${shown.subject}\n\n${shown.body}\n\n${shown.call_to_action}`}
                    />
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
                    Pick a scenario or write your own, then hit{" "}
                    <strong style={{ color: "var(--color-grey-700)" }}>Generate email</strong> to see a send-ready draft.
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
                    {reference
                      ? "The ideal output this scenario is scored against."
                      : "Custom inputs have no reference email — pick a sample scenario to see one."}
                  </span>
                </div>
                {reference && <p style={{ ...BODY, color: "var(--color-grey-600)" }}>{reference}</p>}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable (e.g. non-secure context) */
    }
  }
  return (
    <button onClick={copy} style={COPY_BTN}>
      {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
      {copied ? "Copied" : label}
    </button>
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
const GRID: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))",
  gap: 24,
  alignItems: "start",
};
const SELECT: React.CSSProperties = {
  width: "100%", padding: "12px 40px 12px 14px", borderRadius: 12, border: "1px solid var(--color-grey-200)",
  background: "var(--color-grey-50)", fontSize: 14, fontWeight: 500, color: "var(--color-grey-900)",
  cursor: "pointer", outline: "none",
};
const INPUT_FIELD: React.CSSProperties = {
  width: "100%", padding: "13px 14px", borderRadius: 12, border: "1px solid var(--color-grey-200)",
  background: "#fff", fontSize: 14, fontWeight: 500, color: "var(--color-grey-900)", marginBottom: 22,
  lineHeight: 1.4, outline: "none", resize: "vertical", fontFamily: "var(--font-secondary)",
};
const FACT_ROW: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 10, padding: "8px 11px", borderRadius: 11,
  border: "1px solid var(--color-grey-200)", background: "var(--color-grey-50)",
};
const FACT_DOT: React.CSSProperties = {
  flex: "none", width: 6, height: 6, borderRadius: 9999, background: "var(--color-purple-400)",
};
const FACT_INPUT: React.CSSProperties = {
  flex: 1, border: "none", background: "transparent", outline: "none",
  fontSize: 13.5, color: "var(--color-grey-800)", lineHeight: 1.45, fontFamily: "var(--font-secondary)",
};
const FACT_REMOVE: React.CSSProperties = {
  flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center",
  width: 22, height: 22, borderRadius: 6, border: "none", background: "transparent",
  color: "var(--color-grey-400)", cursor: "pointer",
};
const ADD_BTN: React.CSSProperties = {
  flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center",
  width: 40, borderRadius: 11, border: "1px solid var(--color-purple-200)",
  background: "var(--color-purple-50)", color: "var(--color-purple-600)", cursor: "pointer",
};
const COPY_BTN: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 9,
  border: "1px solid var(--color-grey-200)", background: "#fff", color: "var(--color-grey-600)",
  fontSize: 12, fontWeight: 600, cursor: "pointer",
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
