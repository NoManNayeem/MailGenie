"""Metric 4 (support): Deterministic Quality Score (DQS) — no LLM.

A fast, objective gate over structural and formatting properties. Weight 10%.
"""

from __future__ import annotations

import re

import textstat

from app.schemas import DeterministicQualityResult, GeneratedEmail

# Tunable bounds
_SUBJECT_MIN, _SUBJECT_MAX = 15, 90
_BODY_MIN_WORDS, _BODY_MAX_WORDS = 25, 220
_GREETING_RE = re.compile(r"^\s*(hi|hello|hey|dear|greetings|good)\b", re.IGNORECASE)
_CLOSING_RE = re.compile(
    r"(regards|sincerely|best|cheers|warmly|thanks|thank you|appreciation|see you)",
    re.IGNORECASE,
)


def evaluate_deterministic(email: GeneratedEmail) -> DeterministicQualityResult:
    passed: list[str] = []
    failed: list[str] = []

    # Subject present + length bounds
    subj_len = len(email.subject.strip())
    if _SUBJECT_MIN <= subj_len <= _SUBJECT_MAX:
        passed.append(f"subject_length_ok ({subj_len} chars)")
    else:
        failed.append(f"subject_length_out_of_bounds ({subj_len} chars)")

    # CTA present
    if email.call_to_action.strip():
        passed.append("cta_present")
    else:
        failed.append("cta_missing")

    # Body word-count bounds
    words = len(email.body.split())
    if _BODY_MIN_WORDS <= words <= _BODY_MAX_WORDS:
        passed.append(f"body_length_ok ({words} words)")
    else:
        failed.append(f"body_length_out_of_bounds ({words} words)")

    # Greeting
    if _GREETING_RE.search(email.body):
        passed.append("greeting_present")
    else:
        failed.append("greeting_missing")

    # Closing / sign-off
    if _CLOSING_RE.search(email.body):
        passed.append("closing_present")
    else:
        failed.append("closing_missing")

    # Readability (Flesch reading ease): reward readable business prose (>= 40)
    try:
        flesch = textstat.flesch_reading_ease(email.body)
    except Exception:
        flesch = 0.0
    if flesch >= 40:
        passed.append(f"readability_ok (flesch={flesch:.0f})")
    else:
        failed.append(f"readability_low (flesch={flesch:.0f})")

    total = len(passed) + len(failed)
    score = round(100 * len(passed) / total, 1) if total else 0.0
    return DeterministicQualityResult(
        score=score, checks_passed=passed, checks_failed=failed
    )
