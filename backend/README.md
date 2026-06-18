# MailGenie Backend

FastAPI + PydanticAI + pydantic-evals service for generating and evaluating professional emails.

See the root [README](../README.md) for full setup. Quick start:

```bash
uv sync
uv run uvicorn app.main:app --reload --port 8000
# Run the full benchmark + write reports:
uv run python -m app.cli benchmark
```
