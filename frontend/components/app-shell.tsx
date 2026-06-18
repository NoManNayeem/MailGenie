"use client";

import { useState } from "react";
import { Compose } from "@/components/compose";
import { Evaluation } from "@/components/evaluation";
import { ChartIcon, MailIcon, PenIcon } from "@/components/icons";
import type { MetricDefinition, Report, Scenario } from "@/lib/types";

type Tab = "compose" | "eval";

export function AppShell({
  scenarios,
  report,
  metricDefs,
  modelDisplay,
}: {
  scenarios: Scenario[];
  report: Report | null;
  metricDefs: MetricDefinition[];
  modelDisplay: string;
}) {
  const [tab, setTab] = useState<Tab>("compose");

  return (
    <div style={{ minHeight: "100vh", background: "var(--color-grey-100)", color: "var(--color-grey-900)" }}>
      {/* Top bar */}
      <header style={HEADER}>
        <div style={HEADER_INNER}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={LOGO}>
              <MailIcon />
            </div>
            <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
              <span style={{ fontFamily: "var(--font-primary)", fontWeight: 700, fontSize: 18, letterSpacing: "-0.02em", color: "var(--color-grey-900)" }}>
                MailGenie
              </span>
              <span style={{ fontSize: 11, color: "var(--color-grey-500)", fontWeight: 500, letterSpacing: "0.02em" }}>
                Email Generation Assistant
              </span>
            </div>
          </div>

          <nav style={NAV}>
            <TabBtn active={tab === "compose"} onClick={() => setTab("compose")} icon={<PenIcon />} label="Compose" />
            <TabBtn active={tab === "eval"} onClick={() => setTab("eval")} icon={<ChartIcon />} label="Evaluation" />
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span style={CONCEPT_PILL}>
              <span style={{ width: 6, height: 6, borderRadius: 9999, background: "var(--color-purple-500)" }} />
              Live
            </span>
          </div>
        </div>
      </header>

      {tab === "compose" ? (
        <Compose scenarios={scenarios} />
      ) : (
        <Evaluation report={report} metricDefs={metricDefs} modelDisplay={modelDisplay} />
      )}
    </div>
  );
}

function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "inline-flex", alignItems: "center", gap: 8, padding: "9px 18px", borderRadius: 9999,
        fontFamily: "var(--font-secondary)", fontSize: 14, fontWeight: 600, cursor: "pointer",
        border: "1px solid transparent", transition: "all 150ms ease",
        background: active ? "#181B26" : "transparent",
        color: active ? "#fff" : "#788496",
      }}
    >
      {icon}
      {label}
    </button>
  );
}

const HEADER: React.CSSProperties = {
  position: "sticky", top: 0, zIndex: 20, background: "rgba(255,255,255,0.82)", backdropFilter: "blur(20px)",
  borderBottom: "1px solid var(--color-grey-200)",
};
const HEADER_INNER: React.CSSProperties = {
  maxWidth: 1280, margin: "0 auto", padding: "0 32px", height: 68, display: "flex",
  alignItems: "center", justifyContent: "space-between",
};
const LOGO: React.CSSProperties = {
  width: 38, height: 38, borderRadius: 11, background: "var(--color-purple-500)", display: "flex",
  alignItems: "center", justifyContent: "center", color: "#fff",
  boxShadow: "inset 0 1px 1px rgba(255,255,255,0.28),inset 0 -1px 2px rgba(0,0,0,0.22),0 2px 8px rgba(99,91,255,0.32)",
};
const NAV: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 4, background: "var(--color-grey-100)",
  border: "1px solid var(--color-grey-200)", borderRadius: 9999, padding: 4,
};
const CONCEPT_PILL: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 12px", borderRadius: 9999,
  background: "var(--color-purple-50)", border: "1px solid var(--color-purple-200)", fontSize: 12,
  fontWeight: 600, color: "var(--color-purple-600)",
};
