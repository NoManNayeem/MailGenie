# MailGenie — Comparative Analysis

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