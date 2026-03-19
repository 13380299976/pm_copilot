"""OpenCode provider - uses OpenCode's AI infrastructure."""
import httpx
import json
from typing import Dict, Any, AsyncIterator

from app.ai.providers.base import BaseAIProvider


class OpenCodeProvider(BaseAIProvider):
    """OpenCode AI provider - uses gmncode.cn API."""
    
    BASE_URL = "https://gmncode.cn/v1"
    
    async def chat(self, messages: list, **kwargs) -> Dict[str, Any]:
        """Send a chat request to OpenCode API."""
        if not self.is_configured():
            return {
                "content": "OpenCode API key not configured. Please set OPENCODE_API_KEY in your .env file.",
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
            "max_tokens": kwargs.get("max_tokens", 4000),
            "stream": kwargs.get("stream", False)
        }
        
        if kwargs.get("temperature"):
            payload["temperature"] = kwargs["temperature"]
        
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(
                    f"{self.BASE_URL}/chat/completions",
                    headers=headers,
                    json=payload
                )
                
                if response.status_code != 200:
                    return {
                        "content": f"OpenCode API error: {response.status_code} - {response.text}",
                        "model": self.model,
                        "error": "api_error"
                    }
                
                data = response.json()
                content = data["choices"][0]["message"]["content"]
                
                if data["choices"][0].get("reasoning"):
                    content = f"{data['choices'][0]['reasoning']}\n\n---\n\n{content}"
                
                return {
                    "content": content,
                    "model": data.get("model", self.model),
                    "usage": data.get("usage", {})
                }
        except httpx.TimeoutException:
            return {
                "content": "Request timed out. Please try again.",
                "model": self.model,
                "error": "timeout"
            }
        except Exception as e:
            return {
                "content": f"Error: {str(e)}",
                "model": self.model,
                "error": "exception"
            }
    
    async def chat_stream(self, messages: list, **kwargs) -> AsyncIterator[str]:
        """Send a streaming chat request to OpenCode API."""
        if not self.is_configured():
            yield "OpenCode API key not configured. Please set OPENCODE_API_KEY in your .env file."
            return
        
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": self.model,
            "messages": messages,
            "max_tokens": kwargs.get("max_tokens", 4000),
            "stream": True
        }
        
        if kwargs.get("temperature"):
            payload["temperature"] = kwargs["temperature"]
        
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                async with client.stream(
                    "POST",
                    f"{self.BASE_URL}/chat/completions",
                    headers=headers,
                    json=payload
                ) as response:
                    if response.status_code != 200:
                        yield f"OpenCode API error: {response.status_code}"
                        return
                    
                    async for line in response.aiter_lines():
                        if line.startswith("data: "):
                            data = line[6:]
                            if data == "[DONE]":
                                return
                            try:
                                chunk = json.loads(data)
                                if "choices" in chunk and len(chunk["choices"]) > 0:
                                    delta = chunk["choices"][0].get("delta", {})
                                    if "content" in delta:
                                        yield delta["content"]
                            except json.JSONDecodeError:
                                continue
        except httpx.TimeoutException:
            yield "Request timed out. Please try again."
        except Exception as e:
            yield f"Error: {str(e)}"
    
    async def chat_with_system(self, system_prompt: str, user_message: str, **kwargs) -> Dict[str, Any]:
        """Send a chat request with system prompt."""
        return await self.chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ], **kwargs)
    
    async def chat_with_system_stream(self, system_prompt: str, user_message: str, **kwargs) -> AsyncIterator[str]:
        """Send a streaming chat request with system prompt."""
        async for chunk in self.chat_stream([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ], **kwargs):
            yield chunk
