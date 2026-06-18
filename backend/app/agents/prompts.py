"""Prompt templates for the generator agent.

Two strategies are benchmarked head-to-head:

* **Strategy A — Advanced** : a GPT-5-era instruction-spec prompt — short role,
  XML-tagged faithfulness / tone / style / output sections, and an explicit
  precedence line. No chain-of-thought request and no few-shot (both hurt
  GPT-5-class models on a structured, copy-the-facts task).
* **Strategy B — Baseline** : a plain zero-shot instruction prompt.

Both emit the same structured ``GeneratedEmail`` so they can be scored identically.

Design follows OpenAI's GPT-5 / 5.2 prompting guidance: these models are highly
literal, reason internally (so prompted CoT wastes tokens and can leak into output
fields), adhere well to concrete length guidance, and prefer terse XML-tagged specs
over long personas or few-shot examples.
"""

from __future__ import annotations

from app.schemas import EmailRequest

# Strategy identifiers used across the app / API.
STRATEGY_A = "advanced"  # GPT-5-era instruction-spec prompt
STRATEGY_B = "baseline"  # zero-shot instruction

STRATEGY_LABELS = {
    STRATEGY_A: "Instruction-spec prompt (role + faithfulness/tone/format rules)",
    STRATEGY_B: "Zero-shot instruction prompt",
}

# ─── Strategy A: advanced instruction-spec prompt ───────────────────

SYSTEM_PROMPT_ADVANCED = """\
You write short, professional business emails from the given inputs (Intent, Key Facts, Tone).

<faithfulness>
- Use ONLY the information in Key Facts. Do not add, infer, or invent any name, number,
  date, time, price, title, link, or commitment that is not explicitly given.
- Include EVERY Key Fact. Omitting one is a failure. You may rephrase for flow, but never
  change a name, number, date, or quantity.
- Do not promise actions, deadlines, discounts, or follow-ups that are not stated.
- If a recipient or sender name is not given, use a neutral greeting/sign-off — never invent one.
</faithfulness>

<tone>
Commit fully to the SINGLE requested Tone — it should be unmistakable to the reader, not
merely "professional and neutral":
- Formal: full sentences, no contractions, courteous distance, no slang.
- Warm: friendly and personable; open with a genuine, specific positive line and use warm phrasing.
- Casual: contractions, relaxed and conversational, business-appropriate.
- Urgent: lead with the time-critical point; direct and action-forward; convey real urgency.
- Empathetic: open by acknowledging the recipient's situation or feelings in a sincere sentence,
  then continue with supportive language.
- Concise: essentials only, short sentences, minimal modifiers.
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
then brevity. Hitting the tone is more important than shaving a few words.\
"""

# ─── Strategy B: zero-shot baseline ─────────────────────────────────

SYSTEM_PROMPT_BASELINE = """\
You are an assistant that writes emails. Given an intent, some key facts, and a tone,
write an appropriate email. Return a subject, body, and call_to_action.\
"""


# ─── Builders ───────────────────────────────────────────────────────


def _format_facts(req: EmailRequest) -> str:
    return "\n".join(f"- {f}" for f in req.key_facts)


def system_prompt_for(strategy: str) -> str:
    return SYSTEM_PROMPT_BASELINE if strategy == STRATEGY_B else SYSTEM_PROMPT_ADVANCED


def build_user_prompt(req: EmailRequest, strategy: str = STRATEGY_A) -> str:
    facts = _format_facts(req)
    if strategy == STRATEGY_B:
        return (
            f"Intent: {req.intent}\n"
            f"Key facts:\n{facts}\n"
            f"Tone: {req.tone}\n\n"
            "Write the email."
        )
    # Advanced: facts placed last in a delimited block (the model copies a clearly
    # delimited block more faithfully than facts paraphrased into prose).
    return (
        f"Intent: {req.intent}\n"
        f"Tone: {req.tone}\n"
        f"<key_facts>\n{facts}\n</key_facts>\n\n"
        "Write the email now."
    )


# ─── Self-critique layer (optional, advanced strategy only) ─────────

CRITIQUE_PROMPT = """\
Check the email you just produced and fix any issue, then return the final structured email:
- Are ALL Key Facts present, with every name/number/date unchanged? ({facts})
- Does it contain anything not in the inputs? Remove it.
- Does the tone match "{tone}" throughout?
- Is it concise, with no filler? Tighten without dropping a fact.
- Is the call to action one clear, actionable sentence?\
"""


def build_critique_prompt(req: EmailRequest) -> str:
    facts = "; ".join(req.key_facts)
    return CRITIQUE_PROMPT.format(facts=facts, tone=req.tone)
