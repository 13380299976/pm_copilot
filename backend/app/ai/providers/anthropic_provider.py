"""Anthropic (Claude) provider implementation."""
import httpx
from typing import Dict, Any

from app.ai.providers.base import BaseAIProvider


class AnthropicProvider(BaseAIProvider):
    """Anthropic Claude API provider."""
    
    BASE_URL = "https://api.anthropic.com/v1"
    
    async def chat(self, messages: list, **kwargs) -> Dict[str, Any]:
        """Send a chat request to Anthropic Claude."""
        if not self.is_configured():
            return {
                "content": "Anthropic API key not configured. Please set ANTHROPIC_API_KEY in your .env file.",
                "model": self.model,
                "error": "not_configured"
            }
        
        system_prompt = ""
        user_messages = []
        
        for msg in messages:
            if msg["role"] == "system":
                system_prompt = msg["content"]
            else:
                user_messages.append(msg)
        
        last_user_message = user_messages[-1]["content"] if user_messages else ""
        
        headers = {
            "x-api-key": self.api_key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": self.model,
            "max_tokens": kwargs.get("max_tokens", 2000),
            "messages": [{"role": msg["role"], "content": msg["content"]} for msg in user_messages]
        }
        
        if system_prompt:
            payload["system"] = system_prompt
        
        payload["temperature"] = kwargs.get("temperature", 0.7)
        
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{self.BASE_URL}/messages",
                headers=headers,
                json=payload
            )
            
            if response.status_code != 200:
                return {
                    "content": f"Anthropic API error: {response.status_code} - {response.text}",
                    "model": self.model,
                    "error": "api_error"
                }
            
            data = response.json()
            return {
                "content": data["content"][0]["text"],
                "model": data.get("model", self.model),
                "usage": data.get("usage", {})
            }
    
    async def chat_with_system(self, system_prompt: str, user_message: str, **kwargs) -> Dict[str, Any]:
        """Send a chat request with system prompt to Claude."""
        return await self.chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ], **kwargs)
