# MailGenie — User Manual

This manual explains how to **use the MailGenie web app** from the browser: the two pages, what
every component does, and how to read the results. No coding required.

> For installation and architecture, see the [README](README.md). This document covers using the
> front-end only.

---

## 1. Opening the app

Open **http://localhost:3000**. You land on a single app with a sticky top bar:

```
✦ MailGenie                 [ ✎ Compose ] [ ▥ Evaluation ]              ● Live
  Email Generation Assistant
```

- **Left:** the MailGenie logo + tagline.
- **Center:** a pill toggle that switches between the two pages — **Compose** and **Evaluation**.
- **Right:** a status pill.

The UI uses a purple accent (`#635BFF`), Plus Jakarta Sans for headings and Inter for body text,
with smooth fades, a generation spinner, and animated score bars.

---

## 2. Compose page

The default page. It turns an intent, key facts, and a tone into a send-ready email. Two cards
sit side by side.

### 2a. Input card (left)

| Control | What it does |
| --- | --- |
| **Test scenario** (dropdown) | Pick one of 10 built-in scenarios. Selecting one fills the Intent, Key facts, and Tone below. |
| **1 · Intent** | The purpose of the email (shown for the selected scenario). |
| **2 · Key facts** | The bullet facts that must appear in the email. (“Add a fact” is a visual affordance in this build.) |
| **3 · Tone** | Tone chips — Formal, Warm, Casual, Urgent, Empathetic, Concise. Click one to override the scenario's default; the active chip turns purple. |
| **Generate email** (purple button) | Sends the inputs to the backend, which generates the email with the advanced prompt. Shows “Generating…” while it runs. |

### 2b. Output card (right)

A segmented control switches between three views:

- **Email** — the generated result: a **Subject**, the **body**, and the **call to action**
  (italic). The generation latency is shown next to “Subject”. While generating, a purple spinner
  shows *“Reasoning through facts and tone…”*. Before the first run, a hint prompts you to generate.
- **Prompt** — the exact prompt sent to the model: the **Role-play + Few-shot + Chain-of-Thought**
  system prompt plus the live-filled task (intent, facts, tone). This documents the advanced
  prompting technique.
- **Reference** — the **human reference email** for the selected scenario (the ideal output it's
  scored against on the Evaluation page).

**Regenerate** (top-right of the card) re-runs generation with the current inputs.

---

## 3. Evaluation page

Switch to **Evaluation** in the top bar. This compares two prompting strategies on the same 10
scenarios:

- **Model A · MailGenie** — the advanced Role-play + Few-shot + Chain-of-Thought prompt.
- **Model B · Baseline** — a plain zero-shot instruction prompt.

### 3a. Metric definition cards (always shown)

Three cards define the custom metrics — tag, name, focus, scoring method, and logic:

| Metric | Method | Measures |
| --- | --- | --- |
| **01 · Fact Recall** | Automated · semantic match | Share of required key facts present in the output. |
| **02 · Tone Accuracy** | LLM-as-judge | How faithfully the register matches the requested tone (1–5 → 0–100). |
| **03 · Conciseness & Clarity** | Script + readability | Penalizes filler/length drift; rewards clear, readable prose. |

### 3b. Results (after a benchmark has been run)

If no benchmark has run yet, you'll see a **“No benchmark results yet”** card with the command to
run one. Once results exist:

- **Winner callout** — a purple banner naming the winning strategy and the overall + tone gaps.
- **Two scorecards** — Model A (purple, “Recommended” badge) and Model B. Each shows the **Overall
  / 100** and an animated bar per metric.
- **Raw scores table** — one row per scenario with A and B columns for each metric (Recall, Tone,
  Concise), plus an **Average** footer row. Model A columns are purple, Model B grey.
- **Comparative analysis** — three cards: *Which performed better*, *Biggest failure mode of B*,
  and *Recommendation* — generated from the live metric data.

### Running a benchmark

The Evaluation results come from a benchmark run on the backend:

- Terminal: `uv run python -m app.cli benchmark`, **or**
- API: `curl -X POST http://localhost:8000/benchmark`

It scores both strategies across all 10 scenarios (~1–2 min), writes the report, and the page
shows it after a reload.

---

## 4. Typical journeys

**“Draft one good email.”** → Compose → pick a scenario (or rely on the defaults) → adjust tone →
**Generate email** → read the Email tab → copy subject/body/CTA.

**“Prove the advanced prompt is better.”** → run the benchmark once → Evaluation → read the winner
callout, scorecards, and analysis.

**“See exactly how the prompt is built.”** → Compose → **Prompt** tab → inspect the Role / Reasoning
steps / Few-shot / Task sections with your inputs filled in.

---

## 5. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Red error in the output card | Missing field, or backend/API key issue | Ensure a scenario is selected and the backend is running with valid API keys |
| “No benchmark results yet” persists | Benchmark not run, or page not reloaded | Run the benchmark, then reload |
| Spinner then nothing | Backend unreachable | Confirm the backend is up at its configured URL |
| Rate-limit error on benchmark | Provider tokens-per-minute cap (common on free tiers) | Wait a minute and retry, or use a higher provider tier |
