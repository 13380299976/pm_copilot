"""OpenRouter provider for flexible LLM access."""
import httpx
from typing import Dict, Any

from app.ai.providers.base import BaseAIProvider


class OpenRouterProvider(BaseAIProvider):
    """OpenRouter API provider - supports many LLMs through a single API."""
    
    BASE_URL = "https://openrouter.ai/api/v1"
    
    async def chat(self, messages: list, **kwargs) -> Dict[str, Any]:
        """Send a chat request to OpenRouter."""
        if not self.is_configured():
            return {
                "content": "OpenRouter API key not configured. Please set OPENROUTER_API_KEY in your .env file.",
                "model": self.model,
                "error": "not_configured"
            }
        
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": kwargs.get("referer", "http://localhost:8000"),
            "X-Title": kwargs.get("app_name", "Project Management Copilot")
        }
        
        payload = {
            "model": self.model,
            "messages": messages,
            "max_tokens": kwargs.get("max_tokens", 2000),
            "temperature": kwargs.get("temperature", 0.7)
        }
        
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{self.BASE_URL}/chat/completions",
                headers=headers,
                json=payload
            )
            
            if response.status_code != 200:
                return {
                    "content": f"OpenRouter API error: {response.status_code} - {response.text}",
                    "model": self.model,
                    "error": "api_error"
                }
            
            data = response.json()
            return {
                "content": data["choices"][0]["message"]["content"],
                "model": data.get("model", self.model),
                "usage": data.get("usage", {})
            }
    
    async def chat_with_system(self, system_prompt: str, user_message: str, **kwargs) -> Dict[str, Any]:
        """Send a chat request with system prompt to OpenRouter."""
        return await self.chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ], **kwargs)
