"""Unit tests for the deterministic Conciseness metric (no LLM calls)."""

from __future__ import annotations

from app.evals.metrics import _IDEAL_MAX, _IDEAL_MIN, measure_conciseness
from app.schemas import GeneratedEmail


def _email(body: str) -> GeneratedEmail:
    return GeneratedEmail(subject="Subject line here", body=body, call_to_action="Reply to confirm.")


def test_in_band_scores_high():
    body = "Hi there. " + "word " * 80  # ~81 words, inside 50–130 band
    res = measure_conciseness(_email(body))
    assert _IDEAL_MIN <= res.word_count <= _IDEAL_MAX
    assert res.score >= 85
    assert any("on target" in n for n in res.notes)


def test_too_short_penalized():
    res = measure_conciseness(_email("Too short."))
    assert res.word_count < _IDEAL_MIN
    assert res.score < 100
    assert any("Too short" in n for n in res.notes)


def test_too_long_penalized():
    res = measure_conciseness(_email("word " * 200))  # 200 words > 130
    assert res.word_count > _IDEAL_MAX
    assert res.score < 100
    assert any("Too long" in n for n in res.notes)


def test_filler_penalized():
    clean = "Hi there. " + "clear sentence here. " * 25
    filler = "I am writing to inform you. " + "clear sentence here. " * 25
    assert measure_conciseness(_email(filler)).score < measure_conciseness(_email(clean)).score


def test_score_bounds():
    res = measure_conciseness(_email("x"))
    assert 0.0 <= res.score <= 100.0
