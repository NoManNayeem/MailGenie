# ✉️ MailGenie

> **An Agentic Email Generation & Evaluation Platform.**

MailGenie turns an `Intent + Key Facts + Tone` into a polished, professional email — then scores
every email with four custom metrics (three LLM-as-judge + one deterministic), benchmarks two
LLMs across two providers on the same 10-scenario dataset, and renders the whole story in a clean
Next.js dashboard.

Built with the latest stable stack as of **June 2026**:
**PydanticAI 1.107 · pydantic-evals · FastAPI · Next.js 16.2 · React 19.2 · shadcn (Tailwind v4).**

---

## Table of contents

- [Highlights](#highlights)
- [System architecture](#system-architecture)
- [How an evaluation flows](#how-an-evaluation-flows)
- [The custom metrics](#the-custom-metrics)
- [Prompting strategy](#prompting-strategy)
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
- 📐 **Four custom metrics** — Fact Fidelity, Tone Alignment, Professional Communication (LLM judges) + Deterministic Quality (pure Python), blended into a weighted Overall score.
- ⚖️ **Cross-provider benchmark** — OpenAI vs Groq on the same 10 scenarios, same judge, same metrics.
- 📊 **Live dashboard** — generate-and-score form, leaderboard + chart, expandable per-scenario judge reasoning, and an auto-written comparative analysis.
- 📦 **Reproducible reports** — `results.csv`, `results.json`, and `analysis.md` written on every benchmark run.
- 🐳 **One command up** — `docker compose up --build`.

---

## System architecture

```mermaid
flowchart TB
    user([User / Browser])

    subgraph FE["Frontend — Next.js 16 + shadcn"]
        form["Generate form"]
        board["Leaderboard + chart"]
        scen["Scenario results<br/>(expandable judge reasoning)"]
        ana["Comparative analysis"]
    end

    subgraph BE["Backend — FastAPI + PydanticAI"]
        gen["Email Generator Agent"]
        subgraph JUDGES["Evaluation"]
            ffs["Fact Fidelity judge (40%)"]
            tas["Tone Alignment judge (30%)"]
            pcs["Professional Comm judge (20%)"]
            dqs["Deterministic checks (10%)"]
        end
        agg["Aggregator → weighted Overall"]
        bench["Benchmark runner"]
        reports[("results.csv<br/>results.json<br/>analysis.md")]
    end

    subgraph LLM["LLM Providers"]
        openai["OpenAI<br/>gpt-5.4 · judge gpt-5.5"]
        groq["Groq<br/>openai/gpt-oss-120b"]
    end

    user --> FE
    FE -- "server-side fetch<br/>(API_INTERNAL_URL, no CORS)" --> BE
    gen --> ffs & tas & pcs & dqs
    ffs & tas & pcs & dqs --> agg
    bench --> gen
    agg --> bench
    bench --> reports
    gen -. calls .-> openai & groq
    ffs & tas & pcs -. judge calls .-> openai
```

**Why this shape?** The frontend talks to the backend **server-side** (React Server Components +
Server Actions), so the backend URL stays private and there's **no browser CORS** to manage. The
backend is a thin FastAPI layer over PydanticAI agents; evaluation is a fan-out of independent
judges that the aggregator blends into one score.

---

## How an evaluation flows

```mermaid
sequenceDiagram
    autonumber
    participant U as User (form)
    participant API as FastAPI
    participant G as Generator Agent
    participant J as Judges (FFS/TAS/PCS)
    participant D as Deterministic (DQS)
    participant A as Aggregator

    U->>API: POST /evaluate {intent, key_facts, tone, model}
    API->>G: generate(prompt)  %% Role + Few-Shot + Structured Output
    G-->>API: GeneratedEmail{subject, body, cta}
    par LLM judges (concurrent)
        API->>J: score email vs facts/tone/quality
        J-->>API: FFS, TAS, PCS (+ reasoning)
    and Deterministic
        API->>D: structural & readability checks
        D-->>API: DQS (+ passed/failed)
    end
    API->>A: combine
    A-->>API: Overall = .40·FFS + .30·TAS + .20·PCS + .10·DQS
    API-->>U: EvaluationResult {email, metrics, summary}
```

The **benchmark** repeats this for every `(model × scenario)` pair (with a concurrency cap to
respect provider rate limits), then writes the three report files and the comparative analysis.

---

## The custom metrics

```mermaid
flowchart LR
    email["Generated email"] --> FFS & TAS & PCS & DQS
    FFS["Fact Fidelity<br/>40% · LLM judge"] --> O((Overall))
    TAS["Tone Alignment<br/>30% · LLM judge"] --> O
    PCS["Professional Comm<br/>20% · LLM judge"] --> O
    DQS["Deterministic Quality<br/>10% · Python"] --> O
```

| Metric | Weight | Type | What it measures | Output detail |
| --- | --- | --- | --- | --- |
| **Fact Fidelity (FFS)** | 40% | LLM judge | Every key fact present & accurate; no hallucinations | `missing_facts`, `hallucinated_facts`, reasoning |
| **Tone Alignment (TAS)** | 30% | LLM judge | Match to requested tone (word choice, formality, emotion) | `detected_tone`, reasoning |
| **Professional Communication (PCS)** | 20% | LLM judge | Greeting/closing, structure, grammar, CTA effectiveness | `issues[]`, reasoning |
| **Deterministic Quality (DQS)** | 10% | Python (no LLM) | Subject/CTA present, length bounds, greeting/closing, Flesch readability ≥ 40 | `checks_passed`, `checks_failed` |

`Overall = 0.40·FFS + 0.30·TAS + 0.20·PCS + 0.10·DQS`

Each LLM dimension is judged **separately** (more reliable than one mega-rubric), and DQS runs
with **no LLM** so part of the score is fully objective and free.

---

## Prompting strategy

The generator uses an **advanced, layered prompt** — *Role + Few-Shot + Structured Output*, with
an optional *Self-Critique* revision pass:

```mermaid
flowchart LR
    R["1 Role<br/>expert comms persona"] --> F["2 Few-Shot<br/>2 ideal examples"]
    F --> S["3 Structured Output<br/>typed GeneratedEmail"]
    S --> C{"Self-critique?<br/>(optional)"}
    C -- yes --> Rev["Critique vs rubric → revise"]
    C -- no --> Out["Final email"]
    Rev --> Out
```

| Layer | Technique | Purpose |
| --- | --- | --- |
| Role | Expert email-writing persona | Sets the quality bar and voice |
| Few-Shot | Two curated input→email exemplars | Anchors format and tone fidelity |
| Structured Output | Pydantic schema enforced by PydanticAI | Guarantees parseable subject/body/CTA |
| Self-Critique *(optional)* | Generate → critique → revise | Lifts fact recall & professionalism |

The full template lives in [`backend/app/agents/prompts.py`](backend/app/agents/prompts.py).

---

## Models & providers

| Role | Model | Provider |
| --- | --- | --- |
| **Judge** | `gpt-5.5` | OpenAI |
| **Candidate A** | `gpt-5.4` | OpenAI |
| **Candidate B** | `openai/gpt-oss-120b` | Groq |

Candidates deliberately **exclude the judge's exact model** to limit LLM-as-judge
self-preference bias, and every dimension is scored independently. Adding more models is a
one-line change — pass `--models …` to the CLI or a JSON body to `POST /benchmark`.

---

## Project structure

```
MailGenie/
├── backend/                      FastAPI + PydanticAI + pydantic-evals (uv, Python 3.12)
│   ├── app/
│   │   ├── agents/               generator.py + prompts.py (prompting strategy)
│   │   ├── evals/                judges.py (FFS/TAS/PCS) · deterministic.py (DQS) · aggregator.py
│   │   ├── data/                 scenarios.yaml — 10 scenarios + human reference emails
│   │   ├── reports/              generated results.csv / results.json / analysis.md
│   │   ├── benchmark.py          benchmark runner + report writers
│   │   ├── cli.py                python -m app.cli benchmark
│   │   ├── config.py             settings (models, keys, CORS)
│   │   ├── dataset.py            scenario loader
│   │   ├── schemas.py            shared Pydantic models
│   │   └── main.py               FastAPI routes
│   ├── pyproject.toml            uv-managed deps
│   └── Dockerfile
├── frontend/                     Next.js 16 + shadcn dashboard
│   ├── app/                      layout · page · server actions · globals.css
│   ├── components/               leaderboard · scenario-results · generate-form · ui/*
│   ├── lib/                      api client · types · utils
│   └── Dockerfile
├── docker-compose.yml
├── .env.example                  copy to .env and add API keys
├── README.md
└── User_Manual.md                how to use the app from the browser
```

---

## Quick start (Docker)

```bash
cp .env.example .env          # then add your OPENAI_API_KEY and GROQ_API_KEY
docker compose up --build
```

- **Frontend** → http://localhost:3000
- **Backend API docs** → http://localhost:8000/docs

Populate the dashboard with a benchmark run (one-time, ~1–2 min):

```bash
curl -X POST http://localhost:8000/benchmark
```

Then refresh the frontend — the leaderboard, scenario results, and analysis appear.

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
uv run python -m app.cli benchmark        # writes app/reports/*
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
| `GET` | `/config` | Models, weights, metric definitions |
| `GET` | `/scenarios` | The 10 scenarios + reference emails |
| `POST` | `/generate?model=` | Generate one email |
| `POST` | `/evaluate` | Generate **and** score one email (all 4 metrics) |
| `POST` | `/benchmark` | Run all models × scenarios; write reports |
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
      "intent": "Follow up after a product demo",
      "key_facts": ["Demo was on Tuesday", "They asked about SSO support", "Offer a 14-day trial"],
      "tone": "formal"
    },
    "model": "openai:gpt-5.4"
  }'
```
</details>

---

## Reports & deliverables

Every benchmark run writes to `backend/app/reports/`:

| File | Contents |
| --- | --- |
| **`results.csv`** | Raw per-scenario scores (FFS/TAS/PCS/DQS/Overall + latency) for all 10 scenarios × both models |
| **`results.json`** | Full structured detail incl. judge reasoning, missing/hallucinated facts, metric definitions, and per-model averages |
| **`analysis.md`** | One-page comparative analysis: winner, the lower performer's biggest failure mode, and the production recommendation justified by metric data |

---

## Configuration

All configuration is via `.env` (see [`.env.example`](.env.example)):

| Variable | Default | Notes |
| --- | --- | --- |
| `OPENAI_API_KEY` | — | Required for Candidate A + the judge |
| `GROQ_API_KEY` | — | Required for Candidate B |
| `JUDGE_MODEL` | `openai:gpt-5.5` | LLM-as-judge model |
| `MODEL_A` | `openai:gpt-5.4` | Candidate A |
| `MODEL_B` | `groq:openai/gpt-oss-120b` | Candidate B |
| `BACKEND_PORT` | `8000` | FastAPI port |
| `CORS_ORIGINS` | `http://localhost:3000` | Allowed browser origins |
| `FRONTEND_PORT` | `3000` | Next.js port |
| `API_INTERNAL_URL` | `http://backend:8000` | Server-side URL the frontend uses (compose network) |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Browser-visible URL (only if a client calls the API directly) |

---

## Design notes & rationale

- **PydanticAI + pydantic-evals, nothing heavier.** Structured output, multi-provider, and
  LLM-as-judge all come from one coherent toolset — no orchestration framework needed for a
  generate-then-score pipeline.
- **Server-side data fetching.** Read-heavy views use React Server Components fetching FastAPI
  directly; the interactive form uses a Server Action. The backend URL never reaches the browser
  and there's no CORS to configure.
- **Judge-bias mitigation.** The judge model is excluded from the candidate set, and each quality
  dimension is judged separately with written reasoning, reducing self-preference and halo effects.
- **Part-objective scoring.** DQS is pure Python, so 10% of the Overall is deterministic,
  reproducible, and free — a useful fast-fail gate before the paid LLM judges.
- **Rate-limit safety.** The benchmark caps concurrent `(scenario × model)` pipelines so large
  runs don't trip provider limits.

---

## Further reading

- **[User_Manual.md](User_Manual.md)** — how to use the app from the browser, screen by screen.
- **Backend deep-dive** — [`backend/app/agents/prompts.py`](backend/app/agents/prompts.py) (prompting),
  [`backend/app/evals/`](backend/app/evals/) (metrics), [`backend/app/benchmark.py`](backend/app/benchmark.py) (runner + reports).
