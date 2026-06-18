"""Load evaluation scenarios from YAML."""

from __future__ import annotations

from pathlib import Path

import yaml
from pydantic import BaseModel

from app.schemas import EmailRequest

_SCENARIOS_PATH = Path(__file__).parent / "data" / "scenarios.yaml"


class Scenario(BaseModel):
    name: str
    intent: str
    tone: str
    key_facts: list[str]
    reference_email: str

    @property
    def request(self) -> EmailRequest:
        return EmailRequest(intent=self.intent, key_facts=self.key_facts, tone=self.tone)


def load_scenarios() -> list[Scenario]:
    raw = yaml.safe_load(_SCENARIOS_PATH.read_text())
    return [Scenario(**item) for item in raw]
