"""One official Anthropic client and forced, Pydantic-validated tool responses."""

from contextlib import asynccontextmanager
from typing import TypeVar

from anthropic import AsyncAnthropic
from pydantic import BaseModel, ValidationError

from ..core.config import Settings

T = TypeVar("T", bound=BaseModel)


class AIUnavailable(RuntimeError):
    pass


class AIOutputError(RuntimeError):
    pass


@asynccontextmanager
async def client_context(settings: Settings, client: AsyncAnthropic | None):
    if client is not None:
        yield client
    else:
        if not settings.anthropic_api_key.get_secret_value().strip():
            raise AIUnavailable(
                "Set ANTHROPIC_API_KEY in backend/.env to enable AI requests."
            )
        async with AsyncAnthropic(
            api_key=settings.anthropic_api_key.get_secret_value(),
            timeout=settings.ai_timeout_seconds,
            max_retries=1,
        ) as owned:
            yield owned


async def generate_json(
    *,
    system: list[dict],
    messages: list[dict],
    schema: type[T],
    settings: Settings | None = None,
    client: AsyncAnthropic | None = None,
) -> T:
    settings = settings or Settings()
    name = "submit_" + schema.__name__.lower()
    async with client_context(settings, client) as active:
        response = await active.messages.create(
            model=settings.anthropic_model,
            max_tokens=6000,
            system=system,
            messages=messages,
            tools=[
                {
                    "name": name,
                    "description": "Submit the complete structured result. Use only facts supplied in the input; never guess missing facts.",
                    "input_schema": schema.model_json_schema(),
                }
            ],
            tool_choice={
                "type": "tool",
                "name": name,
                "disable_parallel_tool_use": True,
            },
        )
    if response.stop_reason != "tool_use":
        raise AIOutputError("AI did not finish a structured response. Please retry.")
    blocks = [
        block
        for block in response.content
        if block.type == "tool_use" and block.name == name
    ]
    if len(blocks) != 1:
        raise AIOutputError(
            "AI returned an unexpected structured response. Please retry."
        )
    try:
        return schema.model_validate(blocks[0].input)
    except ValidationError as exc:
        raise AIOutputError(
            "AI returned invalid fields. No data was saved; please retry."
        ) from exc
