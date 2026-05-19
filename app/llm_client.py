from __future__ import annotations

import asyncio
from typing import Any

import httpx

from app.config import Settings


SYSTEM_PROMPT = (
    "You are Team Brief AI, an internal assistant for product and engineering teams. "
    "Answer with practical, concise, actionable guidance in Russian. "
    "Use short sections, bullets where useful, and include risks or assumptions if relevant. "
    "If request is ambiguous, state what is missing and suggest next steps."
)


class LLMError(Exception):
    """Raised when LLM provider returns an invalid or failed response."""


def _extract_retry_after(response: httpx.Response, details: Any) -> float | None:
    header_value = response.headers.get("Retry-After")
    if header_value:
        try:
            return max(0.0, float(header_value))
        except ValueError:
            pass

    if isinstance(details, dict):
        metadata = details.get("error", {}).get("metadata", {})
        retry_after = metadata.get("retry_after_seconds")
        if isinstance(retry_after, (int, float)):
            return max(0.0, float(retry_after))
    return None


def _format_provider_error(status_code: int, details: Any) -> str:
    if isinstance(details, dict):
        error = details.get("error", {})
        message = error.get("message")
        metadata = error.get("metadata", {})
        provider = metadata.get("provider_name")
        if message and provider:
            return f"LLM provider error ({status_code}, {provider}): {message}"
        if message:
            return f"LLM provider error ({status_code}): {message}"
    return f"LLM provider error ({status_code}): {details}"


async def ask_llm(question: str, settings: Settings) -> str:
    if not settings.openai_api_key:
        raise LLMError("OPENAI_API_KEY is missing. Add it to your .env file.")

    endpoint = f"{settings.openai_base_url.rstrip('/')}/chat/completions"
    models = [settings.openai_model, *settings.openai_fallback_models]
    unique_models: list[str] = []
    for model in models:
        if model and model not in unique_models:
            unique_models.append(model)

    headers = {
        "Authorization": f"Bearer {settings.openai_api_key}",
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        last_error_message = "No model response received."
        for idx, model in enumerate(unique_models):
            payload: dict[str, Any] = {
                "model": model,
                "temperature": 0.3,
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": question},
                ],
            }

            for attempt in range(2):
                try:
                    response = await client.post(endpoint, json=payload, headers=headers)
                except httpx.HTTPError as exc:
                    raise LLMError(f"Network error while connecting to LLM provider: {exc}") from exc

                if response.status_code < 400:
                    data = response.json()
                    try:
                        return data["choices"][0]["message"]["content"].strip()
                    except (KeyError, IndexError, AttributeError) as exc:
                        raise LLMError("Unexpected LLM response format.") from exc

                try:
                    details = response.json()
                except ValueError:
                    details = response.text

                status_code = response.status_code
                last_error_message = _format_provider_error(status_code, details)

                if status_code == 429 and attempt == 0:
                    retry_after = _extract_retry_after(response, details)
                    if retry_after and retry_after <= 30:
                        await asyncio.sleep(retry_after)
                        continue

                can_try_next_model = idx < len(unique_models) - 1 and status_code in {404, 429, 503}
                if can_try_next_model:
                    break

                raise LLMError(last_error_message)

        raise LLMError(last_error_message)
