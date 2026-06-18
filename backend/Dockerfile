# MailGenie backend — FastAPI + PydanticAI, managed with uv
FROM python:3.12-slim

# Install uv (static binary)
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

WORKDIR /app

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONUNBUFFERED=1

# Install deps first (cached layer)
COPY pyproject.toml ./
COPY README.md ./
RUN uv sync --no-dev

# App code
COPY app ./app

EXPOSE 8000
CMD ["uv", "run", "--no-dev", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
