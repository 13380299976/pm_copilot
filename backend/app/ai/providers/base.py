"""Base class for AI providers."""
from abc import ABC, abstractmethod
from typing import Dict, Any, AsyncIterator


class BaseAIProvider(ABC):
    """Abstract base class for AI providers."""
    
    def __init__(self, api_key: str, model: str, **kwargs):
        self.api_key = api_key
        self.model = model
    
    @abstractmethod
    async def chat(self, messages: list, **kwargs) -> Dict[str, Any]:
        """Send a chat message and get a response."""
        pass
    
    @abstractmethod
    async def chat_with_system(self, system_prompt: str, user_message: str, **kwargs) -> Dict[str, Any]:
        """Send a chat message with a system prompt."""
        pass
    
    async def chat_stream(self, messages: list, **kwargs) -> AsyncIterator[str]:
        """Send a streaming chat request."""
        result = await self.chat(messages, **kwargs)
        yield result.get("content", "")
    
    async def chat_with_system_stream(self, system_prompt: str, user_message: str, **kwargs) -> AsyncIterator[str]:
        """Send a streaming chat request with system prompt."""
        async for chunk in self.chat_stream([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ], **kwargs):
            yield chunk
    
    def is_configured(self) -> bool:
        """Check if the provider is properly configured."""
        return bool(self.api_key)
