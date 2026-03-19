"""AI provider factory."""
from typing import Optional

from app.core.config import settings
from app.ai.providers.base import BaseAIProvider
from app.ai.providers.openai_provider import OpenAIProvider
from app.ai.providers.anthropic_provider import AnthropicProvider
from app.ai.providers.openrouter_provider import OpenRouterProvider
from app.ai.providers.opencode_provider import OpenCodeProvider


_provider_cache: Optional[BaseAIProvider] = None


def get_ai_provider() -> BaseAIProvider:
    """Get the configured AI provider based on settings.
    
    Priority:
    1. OpenCode (if OPENCODE_API_KEY is set)
    2. OpenRouter (if OPENROUTER_API_KEY is set)
    3. OpenAI (if OPENAI_API_KEY is set)
    4. Anthropic (if ANTHROPIC_API_KEY is set)
    """
    global _provider_cache
    
    if _provider_cache is not None:
        return _provider_cache
    
    if settings.OPENCODE_API_KEY:
        _provider_cache = OpenCodeProvider(
            api_key=settings.OPENCODE_API_KEY,
            model=settings.OPENCODE_MODEL
        )
    elif settings.OPENROUTER_API_KEY:
        _provider_cache = OpenRouterProvider(
            api_key=settings.OPENROUTER_API_KEY,
            model=settings.OPENROUTER_MODEL
        )
    elif settings.OPENAI_API_KEY:
        _provider_cache = OpenAIProvider(
            api_key=settings.OPENAI_API_KEY,
            model=settings.OPENAI_MODEL
        )
    elif settings.ANTHROPIC_API_KEY:
        _provider_cache = AnthropicProvider(
            api_key=settings.ANTHROPIC_API_KEY,
            model=settings.ANTHROPIC_MODEL
        )
    else:
        raise ValueError(
            "No AI provider configured. Please set one of: "
            "OPENCODE_API_KEY, OPENROUTER_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY"
        )
    
    return _provider_cache


def reset_provider_cache():
    """Reset the provider cache (useful for testing or config changes)."""
    global _provider_cache
    _provider_cache = None
