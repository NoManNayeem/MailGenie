# ✉️ MailGenie

> **An Agentic Email Generation & Evaluation Platform.**

MailGenie turns an `Intent + Key Facts + Tone` into a polished, professional email — then scores
every email with three custom metrics and benchmarks two **prompting strategies** head-to-head on
the same 10-scenario dataset: **Strategy A** (an advanced *instruction-spec* prompt — role +
XML-tagged faithfulness/tone/format rules) versus **Strategy B** (a zero-shot baseline). The same
comparison can be run **across multiple models** to show how the gap shrinks as the model gets
stronger. It renders the whole story in a clean, two-page Next.js app.

Built with the latest stable stack as of **June 2026**:
**PydanticAI 1.107 · pydantic-evals · FastAPI · Next.js 16.2 · React 19.2 · Tailwind v4.**

---

## Table of contents

- [Highlights](#highlights)
- [The two pages](#the-two-pages)
- [System architecture](#system-architecture)
- [How an evaluation flows](#how-an-evaluation-flows)
- [The custom metrics](#the-custom-metrics)
- [Prompting strategies (A vs B)](#prompting-strategies-a-vs-b)
- [Models & providers](#models--providers)
- [Project structure](#project-structure)
- [Quick start (Docker)](#quick-start-docker)
- [Local development](#local-development)
- [API reference](#api-reference)
- [Reports & deliverables](#reports--deliverables)
- [Configuration](#configuration)
- [Design notes & rationale](#design-notes--rationale)
- [Further reading](#further-reading)

---

## Highlights

- 🧠 **Structured generation** — a PydanticAI agent emits a typed `GeneratedEmail{subject, body, call_to_action}`, never free text to parse.
- 📐 **Three custom metrics** — Fact Recall (automated semantic match), Tone Accuracy (LLM-as-judge), and Conciseness & Clarity (script + readability), averaged into an Overall score.
- ⚖️ **Strategy benchmark** — the advanced instruction-spec prompt (A) vs a zero-shot baseline (B) on the same 10 scenarios, same metrics, isolating the *prompt* as the variable. Optionally run the same comparison **across models** (e.g. `gpt-5.4` vs `gpt-5.4-mini`).
- 🎨 **Polished two-page UI** — a **Compose** page (scenario picker, tone chips, live Email/Prompt/Reference tabs) and an **Evaluation** page (metric cards, winner callout, A/B scorecards, raw-score table, analysis) with purple accent, Plus Jakarta Sans + Inter, and smooth animations.
- 📦 **Reproducible reports** — `results.csv`, `results.json`, `analysis.md`, and a consolidated **`FINAL_REPORT.md`** written on every benchmark run (mirrored to a tracked top-level `Reports/`).
- ✅ **Tested** — a pytest suite covers the deterministic metric, aggregation, prompt builders, and report generation.
- 🐳 **One command up** — `docker compose up --build`.

---

## The two pages

```mermaid
flowchart LR
    subgraph Compose
        sc["Pick scenario"] --> tone["Adjust tone"] --> gen["Generate email"]
        gen --> views["Email · Prompt · Reference tabs"]
    end
    subgraph Evaluation
        defs["Metric definitions"] --> win["Winner callout"]
        win --> cards["A vs B scorecards"] --> tbl["Raw-score table"] --> an["Comparative analysis"]
    end
```

- **Compose** — generate a send-ready email from a scenario; inspect the exact prompt and the human reference.
- **Evaluation** — compare Strategy A (advanced) vs Strategy B (baseline) across the 10 scenarios on the three metrics.

See **[User_Manual.md](User_Manual.md)** for a component-by-component walkthrough.

---

## System architecture

```mermaid
flowchart TB
    user([User / Browser])

    subgraph FE["Frontend — Next.js 16"]
        compose["Compose page"]
        evalp["Evaluation page"]
    end

    subgraph BE["Backend — FastAPI + PydanticAI"]
        gen["Generator Agent<br/>(strategy A or B)"]
        subgraph METRICS["Evaluation metrics"]
            fr["Fact Recall<br/>(LLM semantic match)"]
            ta["Tone Accuracy<br/>(LLM-as-judge)"]
            cc["Conciseness & Clarity<br/>(script + readability)"]
        end
        agg["Aggregator → Overall (mean)"]
        bench["Benchmark runner"]
        reports[("results.csv<br/>results.json<br/>analysis.md")]
    end

    subgraph LLM["LLM Providers"]
        openai["OpenAI<br/>gen gpt-5.4 · judge gpt-5.5"]
        groq["Groq<br/>openai/gpt-oss-120b"]
    end

    user --> FE
    FE -- "server-side fetch / actions<br/>(API_INTERNAL_URL, no CORS)" --> BE
    gen --> fr & ta & cc
    fr & ta & cc --> agg
    bench --> gen
    agg --> bench
    bench --> reports
    gen -. calls .-> openai
    fr & ta -. judge calls .-> openai
```

**Why this shape?** The frontend talks to the backend **server-side** (React Server Components +
Server Actions), so the backend URL stays private and there's **no browser CORS** to manage. The
backend is a thin FastAPI layer over PydanticAI agents; evaluation is a small fan-out of metrics
the aggregator averages into one score.

---

## How an evaluation flows

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant API as FastAPI
    participant G as Generator (strategy A/B)
    participant J as LLM metrics (Recall, Tone)
    participant S as Script metric (Concise)
    participant A as Aggregator

    U->>API: POST /evaluate {intent, key_facts, tone, strategy}
    API->>G: generate(prompt for strategy)
    G-->>API: GeneratedEmail{subject, body, cta}
    par LLM metrics (concurrent)
        API->>J: Fact Recall + Tone Accuracy
        J-->>API: scores (+ detected tone, covered/missing facts)
    and Script metric
        API->>S: length band + filler + readability
        S-->>API: Conciseness score
    end
    API->>A: combine
    A-->>API: Overall = mean(Recall, Tone, Concise)
    API-->>U: EvaluationResult {email, metrics, summary}
```

The **benchmark** repeats this for every `(strategy × scenario)` pair (with a concurrency cap to
respect provider rate limits), then writes the three report files and the comparative analysis.

---

## The custom metrics

```mermaid
flowchart LR
    email["Generated email"] --> FR & TA & CC
    FR["01 · Fact Recall<br/>automated semantic match"] --> O((Overall<br/>mean))
    TA["02 · Tone Accuracy<br/>LLM-as-judge"] --> O
    CC["03 · Conciseness & Clarity<br/>script + readability"] --> O
```

| # | Metric | Method | What it measures | Output detail |
| --- | --- | --- | --- | --- |
| 01 | **Fact Recall** | Automated · semantic match | Share of required key facts present in the output (paraphrase OK; changed number/date is not) | `covered_facts`, `missing_facts`, reasoning |
| 02 | **Tone Accuracy** | LLM-as-judge | How faithfully the register matches the requested tone (1–5 → 0–100) | `detected_tone`, reasoning |
| 03 | **Conciseness & Clarity** | Script + readability | Penalizes filler and length drift vs an ideal band; rewards readable prose | `word_count`, `notes` |

`Overall = mean(Fact Recall, Tone Accuracy, Conciseness & Clarity)`

Two metrics use an LLM judge; one is pure Python (no LLM), so part of the score is fully
objective, reproducible, and free.

---

## Prompting strategies (A vs B)

The benchmark isolates the **prompt strategy** as the variable — both run on the same model.

```mermaid
flowchart LR
    subgraph A["Strategy A — Advanced (instruction-spec)"]
        R["Concise role"] --> F["&lt;faithfulness&gt;<br/>rules"] --> T["&lt;tone&gt; rubric"] --> S["&lt;style&gt; + &lt;output&gt;<br/>+ precedence"]
    end
    subgraph B["Strategy B — Baseline"]
        TASK_B["Zero-shot instruction"]
    end
```

| Strategy | Prompt | Purpose |
| --- | --- | --- |
| **A — Advanced** | Instruction-spec: a concise role + XML-tagged `faithfulness` / `tone` / `style` / `output` sections + a precedence rule | The documented advanced technique; the recommended production prompt |
| **B — Baseline** | Plain zero-shot instruction | A control to measure the advanced prompt's lift |

This follows current **GPT-5-era prompting guidance**: the models are highly literal and reason
internally, so the advanced prompt deliberately **omits chain-of-thought and few-shot** (both
inflate length and can leak into output fields) in favour of terse, explicit specs. The full
templates live in [`backend/app/agents/prompts.py`](backend/app/agents/prompts.py); the
**Compose → Prompt** tab renders the exact advanced prompt with your inputs filled in.

---

## Models & providers

Both strategies run on a single **generation model** so the comparison measures the prompt, not
the model. A separate, stronger model serves as the **judge** for the Tone Accuracy metric.

| Role | Default model | Provider |
| --- | --- | --- |
| **Generation** (A & B) | `gpt-5.4` | OpenAI |
| **Judge** (Tone Accuracy) | `gpt-5.5` | OpenAI |

Any PydanticAI-supported model works — e.g. `groq:openai/gpt-oss-120b` for fast, low-cost runs.
Set `GENERATION_MODEL` / `JUDGE_MODEL` in `.env`.

**Cross-model comparison.** The same A-vs-B benchmark can be run on several models at once
(`python -m app.cli cross-model --models openai:gpt-5.4 openai:gpt-5.4-mini`). The report then
includes a cross-model table showing how the advanced-vs-baseline gap behaves as model capability
changes — on a strong model the two strategies converge, while the advanced prompt's explicit
faithfulness rules keep **Fact Recall at 100** even on a weaker model where the baseline starts
dropping facts.

---

## Project structure

```
MailGenie/
├── backend/                      FastAPI + PydanticAI + pydantic-evals (uv, Python 3.12)
│   ├── app/
│   │   ├── agents/               generator.py + prompts.py (strategy A vs B)
│   │   ├── evals/                metrics.py (Recall/Tone/Concise) · aggregator.py
│   │   ├── data/                 scenarios.yaml — 10 scenarios + human reference emails
│   │   ├── reports/              generated results.csv / .json / analysis.md / FINAL_REPORT.md
│   │   ├── benchmark.py          benchmark runner, cross-model, report writers
│   │   ├── cli.py                python -m app.cli {benchmark,cross-model,report}
│   │   ├── config.py             settings + describe_model() (provider · model labels)
│   │   ├── dataset.py            scenario loader
│   │   ├── schemas.py            shared Pydantic models
│   │   └── main.py               FastAPI routes
│   ├── tests/                    pytest suite (metrics, aggregator, prompts, reports)
│   ├── pyproject.toml            uv-managed deps
│   └── Dockerfile
├── frontend/                     Next.js 16 app
│   ├── app/                      layout · page · server actions · globals.css (design tokens)
│   ├── components/               app-shell · compose · evaluation · icons
│   ├── public/fonts/             Plus Jakarta Sans (bundled)
│   ├── lib/                      api client · types · utils
│   └── Dockerfile
├── Reports/                      tracked deliverables (FINAL_REPORT.md, CSV/JSON, analysis)
├── docker-compose.yml
├── .env.example                  copy to .env and add API keys
├── README.md
└── User_Manual.md                how to use the app from the browser
```

---

## Quick start (Docker)

```bash
cp .env.example .env          # then add your OPENAI_API_KEY (and GROQ_API_KEY if used)
docker compose up --build
```

- **Frontend** → http://localhost:3000
- **Backend API docs** → http://localhost:8000/docs

Populate the Evaluation page with a benchmark run (one-time, ~1–2 min):

```bash
curl -X POST http://localhost:8000/benchmark
```

Then reload the frontend and open **Evaluation**.

```mermaid
flowchart LR
    a["cp .env.example .env<br/>+ add API keys"] --> b["docker compose up --build"]
    b --> c["POST /benchmark"]
    c --> d["Open localhost:3000"]
```

---

## Local development

**Backend** (needs [uv](https://docs.astral.sh/uv/)):

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
uv run python -m app.cli benchmark        # A vs B on GENERATION_MODEL; writes reports
uv run python -m app.cli cross-model \    # same comparison across several models
  --models openai:gpt-5.4 openai:gpt-5.4-mini
uv run python -m app.cli report           # rebuild reports from cached results.json
uv run pytest -q                          # run the test suite
```

**Frontend** (Node 22+):

```bash
cd frontend
npm install
npm run dev                                # http://localhost:3000
```

For local dev, point the frontend at the local backend:
`API_INTERNAL_URL=http://localhost:8000`.

---

## API reference

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness probe |
| `GET` | `/config` | Models, weights, metric definitions, strategy labels |
| `GET` | `/scenarios` | The 10 scenarios + reference emails |
| `POST` | `/generate?strategy=` | Generate one email (`strategy` = `advanced` or `baseline`) |
| `POST` | `/prompt-preview?strategy=` | Return the exact system + user prompt for the inputs |
| `POST` | `/evaluate` | Generate **and** score one email (all 3 metrics) |
| `POST` | `/benchmark` | Run both strategies × all scenarios; write reports |
| `GET` | `/report` | Latest `results.json` |
| `GET` | `/report/analysis` | Comparative analysis markdown |

Interactive docs (Swagger UI) are served at **`/docs`**.

<details>
<summary>Example: <code>POST /evaluate</code></summary>

```bash
curl -X POST http://localhost:8000/evaluate \
  -H "Content-Type: application/json" \
  -d '{
    "request": {
      "intent": "Chase an overdue invoice",
      "key_facts": ["Invoice #4471 is 21 days overdue", "Amount due is $12,400", "Services pause if unpaid by Friday"],
      "tone": "Urgent"
    },
    "strategy": "advanced"
  }'
```
</details>

---

## Reports & deliverables

Every benchmark run writes to `backend/app/reports/` and mirrors the files to a tracked,
top-level **`Reports/`** directory (the submission deliverables):

| File | Contents |
| --- | --- |
| **`FINAL_REPORT.md`** | Consolidated deliverable: prompt template, the 3 metric definitions/logic, raw evaluation data, cross-model comparison, and the comparative analysis. Print to PDF for submission. |
| **`results.csv`** | Raw per-scenario scores (Fact Recall / Tone Accuracy / Conciseness / Overall + latency) for all 10 scenarios × both strategies |
| **`results.json`** | Full structured detail incl. judge reasoning, covered/missing facts, metric definitions, strategy labels, per-strategy averages, and the cross-model matrix |
| **`analysis.md`** | One-page comparative analysis: winner, the lower performer's biggest failure mode, and the production recommendation justified by metric data |

---

## Configuration

All configuration is via `.env` (see [`.env.example`](.env.example)):

| Variable | Default | Notes |
| --- | --- | --- |
| `OPENAI_API_KEY` | — | Required for generation + the judge |
| `GROQ_API_KEY` | — | Required only if a Groq model is configured |
| `GENERATION_MODEL` | `openai:gpt-5.4` | Model both strategies (A & B) generate with |
| `JUDGE_MODEL` | `openai:gpt-5.5` | LLM-as-judge for Tone Accuracy |
| `BACKEND_PORT` | `8000` | FastAPI port |
| `CORS_ORIGINS` | `http://localhost:3000` | Allowed browser origins |
| `FRONTEND_PORT` | `3000` | Next.js port |
| `API_INTERNAL_URL` | `http://backend:8000` | Server-side URL the frontend uses (compose network) |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Browser-visible URL (only if a client calls the API directly) |

---

## Design notes & rationale

- **Prompt is the variable.** Both A and B run on the same model, so score gaps reflect the
  prompting strategy — exactly what the comparison is meant to isolate.
- **PydanticAI + pydantic-evals, nothing heavier.** Structured output, multi-provider, and
  LLM-as-judge come from one coherent toolset — no orchestration framework needed.
- **Server-side data fetching.** Read-heavy views use React Server Components fetching FastAPI
  directly; Compose uses Server Actions. The backend URL never reaches the browser, and there's no
  CORS to configure.
- **Part-objective scoring.** Conciseness & Clarity is pure Python, so one third of the Overall is
  deterministic, reproducible, and free.
- **GPT-5 judge handling.** GPT-5-class models only accept the default temperature; the judge
  omits the temperature setting for them automatically.
- **Rate-limit safety.** The benchmark caps concurrent `(scenario × strategy)` pipelines so large
  runs don't trip provider limits.

---

## Further reading

- **[User_Manual.md](User_Manual.md)** — how to use the app from the browser, page by page.
- **Backend deep-dive** — [`backend/app/agents/prompts.py`](backend/app/agents/prompts.py) (strategies),
  [`backend/app/evals/`](backend/app/evals/) (metrics), [`backend/app/benchmark.py`](backend/app/benchmark.py) (runner + reports).
```
