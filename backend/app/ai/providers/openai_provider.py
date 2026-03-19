"""OpenAI provider implementation."""
import httpx
from typing import Dict, Any, List

from app.ai.providers.base import BaseAIProvider


class OpenAIProvider(BaseAIProvider):
    """OpenAI API provider."""
    
    BASE_URL = "https://api.openai.com/v1"
    
    async def chat(self, messages: List[Dict[str, str]], **kwargs) -> Dict[str, Any]:
        """Send a chat request to OpenAI."""
        if not self.is_configured():
            return {
                "content": "OpenAI API key not configured. Please set OPENAI_API_KEY in your .env file.",
                "model": self.model,
                "error": "not_configured"
            }
        
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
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
                    "content": f"OpenAI API error: {response.status_code} - {response.text}",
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
        """Send a chat request with system prompt to OpenAI."""
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ]
        return await self.chat(messages, **kwargs)
