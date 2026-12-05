"""One official Anthropic client returning Pydantic-validated structured responses."""

from contextlib import asynccontextmanager
from typing import TypeVar

from anthropic import AsyncAnthropic, BadRequestError, NotFoundError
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


# Models that reject forced tool_choice; they return JSON via structured outputs.
_STRUCTURED_OUTPUT_PREFIXES = ("claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5")


async def generate_json(
    *,
    system: list[dict],
    messages: list[dict],
    schema: type[T],
    settings: Settings | None = None,
    client: AsyncAnthropic | None = None,
    model: str | None = None,
    effort: str | None = None,
) -> T:
    """Return a validated `schema` instance from the model.

    `model` overrides the default (e.g. a stronger model for CV writing). If that
    model declines (refusal / no structured result), the default model retries.
    """
    settings = settings or Settings()
    chosen = model or settings.anthropic_model
    if chosen.startswith(_STRUCTURED_OUTPUT_PREFIXES):
        try:
            return await _structured(
                system=system,
                messages=messages,
                schema=schema,
                settings=settings,
                client=client,
                model=chosen,
                effort=effort,
            )
        except AIOutputError:
            if chosen == settings.anthropic_model:
                raise
    return await _forced_tool(
        system=system,
        messages=messages,
        schema=schema,
        settings=settings,
        client=client,
        model=settings.anthropic_model if model else chosen,
    )


async def _structured(*, system, messages, schema, settings, client, model, effort):
    try:
        async with client_context(settings, client) as active:
            response = await active.with_options(
                timeout=max(settings.ai_timeout_seconds, 180)
            ).messages.parse(
                model=model,
                max_tokens=16000,
                system=system,
                messages=messages,
                output_format=schema,
                output_config={"effort": effort or "medium"},
            )
    except (ValidationError, BadRequestError, NotFoundError) as exc:
        # Invalid JSON, an unsupported schema or an unavailable model: let the
        # default model try instead of failing the user's request.
        raise AIOutputError("Structured response failed. Please retry.") from exc
    if response.stop_reason in ("refusal", "max_tokens") or (
        response.parsed_output is None
    ):
        raise AIOutputError("AI did not finish a structured response. Please retry.")
    try:
        return schema.model_validate(response.parsed_output.model_dump())
    except ValidationError as exc:
        raise AIOutputError(
            "AI returned invalid fields. No data was saved; please retry."
        ) from exc


async def _forced_tool(*, system, messages, schema, settings, client, model):
    name = "submit_" + schema.__name__.lower()
    async with client_context(settings, client) as active:
        response = await active.messages.create(
            model=model,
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
