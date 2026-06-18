"""Prompt templates for the generator agent.

Advanced prompting strategy: **Role + Few-Shot + Structured Output**, with an
optional **Self-Critique** revision pass. See docs/PRD.md §5.
"""

from __future__ import annotations

from app.schemas import EmailRequest

# ─── Role layer ──────────────────────────────────────────────────

SYSTEM_PROMPT = """\
You are an expert executive communications assistant. You write clear, concise, \
professional emails that native English-speaking business readers find natural and \
persuasive.

Rules you always follow:
1. Incorporate EVERY provided key fact, naturally woven into the prose — never as a raw list.
2. Never invent facts, names, dates, numbers, or commitments that were not provided.
3. Match the requested tone precisely in word choice, sentence length, and formality.
4. Produce a specific, actionable call to action.
5. Keep emails tight: a greeting, 1–3 short paragraphs, a clear close. No filler.

You return a structured email with three fields: subject, body, and call_to_action.
The body should include the greeting and sign-off but NOT repeat the subject or the CTA verbatim.\
"""

# ─── Few-shot layer ──────────────────────────────────────────────

FEW_SHOT = """\
Here are two examples of excellent outputs.

EXAMPLE 1
Intent: Follow up after a product demo
Key facts: ["Demo was on Tuesday", "They asked about SSO support", "Offer a 14-day trial"]
Tone: formal
Output:
  subject: "Following up on Tuesday's demo and your SSO question"
  body: "Dear Ms. Carter,\\n\\nThank you for your time during Tuesday's demo. You raised an \
important question about single sign-on, and I'm glad to confirm that SSO is fully supported. \
To let your team evaluate it in your own environment, we'd be happy to set up a 14-day trial.\\n\\nBest regards,\\nJordan"
  call_to_action: "Reply with a convenient day this week and I'll provision your 14-day trial."

EXAMPLE 2
Intent: Apologize for a shipping delay
Key facts: ["Order #4821 delayed by 3 days", "New delivery date is Friday", "Offering 10% refund"]
Tone: empathetic
Output:
  subject: "An update — and an apology — on order #4821"
  body: "Hi Sam,\\n\\nI'm truly sorry: order #4821 has been delayed by three days, and I know \
how frustrating that is when you're counting on it. The good news is it's now scheduled to arrive \
this Friday. To make up for the wait, I've applied a 10% refund to your order.\\n\\nWarmly,\\nAlex"
  call_to_action: "If Friday doesn't work for you, just let me know and I'll find a faster option."
"""

# ─── Task layer ──────────────────────────────────────────────────


def build_user_prompt(req: EmailRequest) -> str:
    facts = "\n".join(f"  - {f}" for f in req.key_facts)
    return (
        f"{FEW_SHOT}\n\n"
        "Now write the email for this request.\n\n"
        f"Intent: {req.intent}\n"
        f"Key facts:\n{facts}\n"
        f"Tone: {req.tone}\n"
    )


# ─── Self-critique layer (optional) ──────────────────────────────

CRITIQUE_PROMPT = """\
Review the email you just produced against these criteria and revise it if needed:
- Are ALL key facts present and accurate? ({facts})
- Does the tone match "{tone}" throughout?
- Is the call to action specific and actionable?
- Is it concise, with no invented information?

Return the improved structured email. If it was already excellent, return it unchanged.\
"""


def build_critique_prompt(req: EmailRequest) -> str:
    facts = "; ".join(req.key_facts)
    return CRITIQUE_PROMPT.format(facts=facts, tone=req.tone)
