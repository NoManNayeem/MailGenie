# MailGenie — User Manual

This manual explains how to **use the MailGenie web app** from the browser: what each screen
does, what every component means, and how to read the results. No coding required.

> For installation and architecture, see the [README](README.md). This document is purely about
> using the front-end.

---

## 1. Opening the app

After the app is running, open **http://localhost:3000** in your browser.

You'll land on a single-page dashboard with a sticky top navigation bar:

```
✦ MailGenie                         Generate   Metrics   Benchmark   Analysis
─────────────────────────────────────────────────────────────────────────────
```

- The **✦ MailGenie** logo (red mark) sits top-left.
- The nav links — **Generate · Metrics · Benchmark · Analysis** — jump-scroll to each section.
- A thin **red→black accent bar** runs across the very top as a brand cue.

The page is organized top-to-bottom into five areas: **Hero → Generate → Metrics → Benchmark → Analysis.**

---

## 2. The Hero

The top banner states what MailGenie does and shows your current configuration as chips:

- **Judge:** the model used to score emails (e.g. `openai:gpt-5.5`).
- **Candidates:** the models being compared (e.g. `openai:gpt-5.4`, `groq:openai/gpt-oss-120b`).

These are read live from the backend, so they always reflect your `.env` settings.

---

## 3. Generate & Evaluate an email (the main interactive tool)

This is the **"Generate"** section — the heart of the app. It has two side-by-side cards.

### 3a. The input card (left)

| Field | What to enter | Example |
| --- | --- | --- |
| **Intent** | The purpose of the email, in one line | `Follow up after a product demo` |
| **Key facts** | The facts that *must* appear — **one per line** | `Demo was on Tuesday`<br>`They asked about SSO support`<br>`Offer a 14-day trial` |
| **Tone** | The desired style | `formal`, `casual`, `urgent`, `empathetic` |
| **Model** | Which model generates the email (dropdown of candidates) | `openai:gpt-5.4` |

Click the red **“Generate & evaluate”** button. While it works, the button shows
**“Generating & evaluating…”** and is disabled so you can't double-submit.

> Behind the scenes the app sends your inputs to the backend, which generates the email **and**
> immediately scores it with all four metrics. Typically takes a few seconds.

### 3b. The result card (right)

When the run finishes, the right card fills in:

- **Score row** — five badges: **Overall, FFS, TAS, PCS, DQS**. Each badge is color-coded:
  - 🟢 **green** = 85–100 (strong)
  - 🟠 **amber** = 70–84 (acceptable)
  - 🔴 **red** = below 70 (needs work)
- **Email preview** — the generated **subject** (bold), **body** (with greeting and sign-off),
  and **call-to-action** (italic).
- **Footer line** — a short recommendation (e.g. *“Production-ready”*), the latency in seconds,
  and which model produced it.

If something goes wrong (missing field, backend/API key issue) a **red error message** appears
under the button explaining what to fix.

---

## 4. The Metrics section

The **"Metrics"** section is a reference: four cards explaining how scoring works. Each card shows:

- A **red weight badge** (its share of the Overall score).
- The metric **type** — *LLM judge* or *Python (no LLM)*.
- A plain-English description of what it measures.

| Metric | Weight | Type | Measures |
| --- | --- | --- | --- |
| **Fact Fidelity (FFS)** | 40% | LLM judge | Are all key facts present and accurate? Any hallucinations? |
| **Tone Alignment (TAS)** | 30% | LLM judge | Does the tone match what you asked for? |
| **Professional Communication (PCS)** | 20% | LLM judge | Greeting, structure, grammar, CTA quality |
| **Deterministic Quality (DQS)** | 10% | Python | Objective checks: subject/CTA present, length, readability |

The **Overall** score is the weighted blend:
`Overall = 0.40·FFS + 0.30·TAS + 0.20·PCS + 0.10·DQS`.

---

## 5. The Benchmark section

The **"Benchmark"** section compares models across a fixed set of 10 test scenarios.

### If you haven't run a benchmark yet

You'll see a dashed **“No benchmark yet”** card telling you how to run one:

- From a terminal: `uv run python -m app.cli benchmark`, **or**
- Trigger it via the API: `POST /benchmark` (e.g. `curl -X POST http://localhost:8000/benchmark`).

Refresh the page after it completes (about 1–2 minutes).

### Once a benchmark exists

**Leaderboard card** — a table plus a bar chart:

- **Table columns:** Model, FFS, TAS, PCS, DQS, **Overall**, Avg latency. The top model is
  marked with a 🏆 and rows are sorted best-first. Every score is a color-coded badge.
- **Bar chart:** the four metric scores side-by-side per model (red = FFS, black = TAS,
  light-red = PCS, grey = DQS) so you can eyeball strengths and weaknesses at a glance.

**Scenario Results card** — a detailed, **expandable** table (one row per scenario × model):

- Click any row (or its ▸ chevron) to **expand** it.
- The expanded panel shows:
  - **Generated email** — the actual subject, body, and CTA produced for that scenario.
  - **Judge reasoning** — each metric's score with the judge's written explanation, plus:
    - **Fact Fidelity:** red tags for any *missing* or *hallucinated* facts.
    - **Tone Alignment:** the tone the judge *detected*.
    - **Professional Communication:** amber tags for flagged *issues*.
    - **Deterministic Quality:** green tags for *passed* checks, red for *failed*.
- Click the row again to collapse it.

This is where you do **failure analysis** — open a low-scoring row and the tags tell you exactly
*why* it lost points (a dropped fact, wrong tone, weak CTA, etc.).

---

## 6. The Analysis section

The **"Analysis"** section shows the auto-generated **comparative summary** (the same text saved
to the report). It answers three questions in plain language:

1. **Which model performed better** (and by how many points).
2. **The lower performer's biggest failure mode** (the metric where it lagged most, with detail).
3. **The production recommendation** — which model to ship and why, justified by the metric data,
   including a cost/speed note when the models are close.

---

## 7. Typical user journeys

**“I just want one good email.”**
→ Go to **Generate**, fill in intent/facts/tone, pick a model, click the red button, read the
result card. Copy the subject, body, and CTA.

**“Which model should we use in production?”**
→ Run the benchmark once, then read the **Leaderboard** (who's on top), open a few **Scenario
Results** rows (why), and finish at **Analysis** (the recommendation).

**“This email scored low — what happened?”**
→ In **Scenario Results**, expand that row. The red/amber tags and judge reasoning show the
missing facts, tone drift, or structural issues that cost points.

---

## 8. Reading scores at a glance

| Badge color | Range | Meaning |
| --- | --- | --- |
| 🟢 Green | 85–100 | Strong — production-ready on this dimension |
| 🟠 Amber | 70–84 | Acceptable — minor edits recommended |
| 🔴 Red | 0–69 | Weak — needs revision |

The same color rule applies everywhere badges appear (result card, leaderboard, scenario rows).

---

## 9. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Red error under the Generate button | Missing field, or backend/API key problem | Fill all fields; check the backend is running and API keys are set |
| Config chips / candidates missing in the Hero | Backend not reachable | Confirm the backend is up at its configured URL |
| “No benchmark yet” never goes away | Benchmark hasn't been run, or page not refreshed | Run the benchmark, then reload the page |
| Scores all red for one model | That model genuinely underperformed, or its API key is invalid | Check the expanded judge reasoning and your provider key |
