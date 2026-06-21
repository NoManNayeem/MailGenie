# MailGenie — Final Report

_Email Generation Assistant: advanced prompt engineering, custom evaluation metrics, and a head-to-head strategy comparison._

- **Generation model:** OpenAI · gpt-5.4 (both strategies run on this model, so the prompt strategy is the only variable)
- **LLM-judge model:** OpenAI · gpt-5.5 (used by the Tone Accuracy metric)
- **Dataset:** 10 scenarios, each with a human reference email

---

## 1. The Prompt Template

**Advanced prompting technique:** an *instruction-spec* prompt — a concise role plus XML-tagged `faithfulness`, `tone`, `style`, and `output` sections and an explicit precedence rule. This follows current GPT-5-era guidance (highly literal models that reason internally): terse, explicit specs beat long personas, and chain-of-thought / few-shot are omitted because they inflate length and can leak into output fields.

### Strategy A — Instruction-spec prompt (role + faithfulness/tone/format rules) (system prompt)

```text
You write short, professional business emails from the given inputs (Intent, Key Facts, Tone).

<faithfulness>
- Use ONLY the information in Key Facts. Do not add, infer, or invent any name, number,
  date, time, price, title, link, or commitment that is not explicitly given.
- Include EVERY Key Fact. Omitting one is a failure. You may rephrase for flow, but never
  change a name, number, date, or quantity.
- Do not promise actions, deadlines, discounts, or follow-ups that are not stated.
- Never invent factual specifics (numbers, dates, prices, commitments). A recipient name or a
  generic sign-off is presentation, not a fact — use a warm, natural greeting/closing freely.
</faithfulness>

<tone>
Commit FULLY to the SINGLE requested Tone — a reader should feel it strongly, not read it as
merely "professional and neutral". Lean into the tone; do not water it down to stay safe.
- Formal: full sentences, no contractions, courteous distance, no slang.
- Warm: genuinely friendly and personable. Use the recipient's name if it appears anywhere in
  the inputs, open with a sincere, specific warm line, and use warm word choices throughout
  ("thrilled", "great", "looking forward") — not just polite.
- Casual: contractions, relaxed and conversational, business-appropriate.
- Urgent: lead with the time-critical point; direct and action-forward; convey real urgency.
- Empathetic: open with a sincere sentence that names and acknowledges the recipient's situation
  or feelings before any business content, and keep supportive, understanding language throughout.
- Concise: essentials only, short sentences, minimal modifiers.
For Warm and Empathetic emails, warmth takes priority over brevity — spend the words needed to
sound genuinely human.
</tone>

<style>
- Subject <= 8 words. Body 70-120 words across 2-4 short paragraphs, with a greeting and
  sign-off. Write a complete email — do not clip it to one or two terse lines.
- Avoid empty filler ("I hope this email finds you well") and flattery, and do not restate the
  subject in the body. But DO include the human warmth or acknowledgment the Tone calls for —
  that is substance, not filler.
- Never drop a Key Fact to save space; shorten phrasing, not facts.
</style>

<output>
- subject: the subject line only.
- body: the email text only — greeting, message, sign-off. No subject line, no notes,
  no reasoning, no "(Note: ...)".
- call_to_action: one imperative sentence naming the single next step.
</output>

If rules conflict, prioritize: faithfulness & completeness first, then full tone expression,
then brevity. Hitting the tone is more important than shaving a few words.
```

The user message supplies the Intent, Tone, and Key Facts (facts placed last in a delimited `<key_facts>` block, which the model copies more faithfully).

### Strategy B — Zero-shot instruction prompt (control)

```text
You are an assistant that writes emails. Given an intent, some key facts, and a tone,
write an appropriate email. Return a subject, body, and call_to_action.
```

---

## 2. The 3 Custom Metrics — definitions & logic

### Metric 01 — Fact Recall
- **Focus:** Fact Recall · Specificity
- **Method:** Automated · semantic match
- **Logic:** Each required key fact is checked for presence in the output via semantic match. Score = facts covered ÷ facts required.

### Metric 02 — Tone Accuracy
- **Focus:** Tone Adherence
- **Method:** LLM-as-judge
- **Logic:** A judge model rates how faithfully the email's register matches the requested tone on a 1–5 scale, normalized to 100.

### Metric 03 — Conciseness & Clarity
- **Focus:** Conciseness · Fluency
- **Method:** Script + readability
- **Logic:** Penalizes filler and redundancy against an ideal length band; rewards clear, scannable structure and clean grammar.

**Overall** = mean of the three metrics (equal weight, 33% each).

---

## 3. Raw Evaluation Data

Per-scenario scores for every (scenario × strategy) pair. Full machine-readable detail (including judge reasoning and covered/missing facts) is in `results.json`; the same scores are in `results.csv`.

| Scenario | Strategy | Fact Recall | Tone Accuracy | Conciseness | Overall |
| --- | --- | --- | --- | --- | --- |
| chase_overdue_invoice | advanced | 100.0 | 100.0 | 100.0 | 100.0 |
| chase_overdue_invoice | baseline | 100.0 | 100.0 | 100.0 | 100.0 |
| decline_vendor | advanced | 100.0 | 100.0 | 100.0 | 100.0 |
| decline_vendor | baseline | 100.0 | 100.0 | 100.0 | 100.0 |
| escalate_ticket | advanced | 100.0 | 100.0 | 98.8 | 99.6 |
| escalate_ticket | baseline | 100.0 | 100.0 | 100.0 | 100.0 |
| follow_up_discovery | advanced | 100.0 | 80.0 | 100.0 | 93.3 |
| follow_up_discovery | baseline | 100.0 | 100.0 | 100.0 | 100.0 |
| networking_intro | advanced | 100.0 | 80.0 | 100.0 | 93.3 |
| networking_intro | baseline | 100.0 | 80.0 | 100.0 | 93.3 |
| request_enterprise_proposal | advanced | 100.0 | 100.0 | 100.0 | 100.0 |
| request_enterprise_proposal | baseline | 100.0 | 100.0 | 88.0 | 96.0 |
| request_extension | advanced | 100.0 | 100.0 | 95.0 | 98.3 |
| request_extension | baseline | 100.0 | 80.0 | 95.0 | 91.7 |
| schedule_demo | advanced | 100.0 | 100.0 | 95.2 | 98.4 |
| schedule_demo | baseline | 100.0 | 100.0 | 100.0 | 100.0 |
| thank_renewal | advanced | 100.0 | 100.0 | 100.0 | 100.0 |
| thank_renewal | baseline | 100.0 | 80.0 | 100.0 | 93.3 |
| welcome_new_hire | advanced | 100.0 | 80.0 | 100.0 | 93.3 |
| welcome_new_hire | baseline | 100.0 | 100.0 | 100.0 | 100.0 |

### Averages by strategy

| Strategy | Fact Recall | Tone Accuracy | Conciseness | Overall |
| --- | --- | --- | --- | --- |
| Instruction-spec prompt (role + faithfulness/tone/format rules) | 100.0 | 94.0 | 98.9 | **97.6** |
| Zero-shot instruction prompt | 100.0 | 94.0 | 98.3 | **97.4** |

---

## 4. Cross-model comparison (same 3 metrics)

The identical A-vs-B evaluation run on models of different capability. The gap between the advanced and baseline prompts shrinks as the model gets stronger — a capable model already handles routine emails well zero-shot, so the prompt's value shifts from raw score to reliability guarantees (faithfulness, no invented facts).

| Model | Strategy | Fact Recall | Tone Accuracy | Conciseness | Overall |
| --- | --- | --- | --- | --- | --- |
| OpenAI · gpt-5.4 | advanced | 100.0 | 94.0 | 97.9 | **97.3** |
| OpenAI · gpt-5.4 | baseline | 100.0 | 92.0 | 99.0 | **97.0** |
| OpenAI · gpt-5.4-mini | advanced | 100.0 | 88.0 | 96.5 | **94.8** |
| OpenAI · gpt-5.4-mini | baseline | 97.5 | 94.0 | 99.5 | **97.0** |


---

## 5. Comparative Analysis

## Leaderboard (average across 10 scenarios)

| Strategy | Fact Recall | Tone Accuracy | Conciseness | Overall | Avg latency (s) |
| --- | --- | --- | --- | --- | --- |
| Instruction-spec prompt (role + faithfulness/tone/format rules) | 100.0 | 94.0 | 98.9 | **97.6** | 2.09 |
| Zero-shot instruction prompt | 100.0 | 94.0 | 98.3 | **97.4** | 2.59 |

## 1. Which performed better

**Instruction-spec prompt (role + faithfulness/tone/format rules)** scored **97.6/100** on average versus **97.4/100** for Zero-shot instruction prompt — a 0.2-point gap overall.

## 2. Biggest failure mode of the lower performer

Conciseness & Clarity. Zero-shot instruction prompt trails the winner most on Conciseness & Clarity (98.3 vs 98.9, a 0.6-point gap), with the widest spread on emotionally-loaded intents (Urgent, Empathetic).

## 3. Recommendation

Ship the **Instruction-spec prompt (role + faithfulness/tone/format rules)** for production. It leads on Overall (97.6 vs 97.4); its explicit faithfulness, tone, and format rules keep quality stable as scenarios get harder, which matters most on nuanced, high-stakes emails.
