from fastapi import APIRouter, Depends, HTTPException, status, Body
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any, AsyncIterator
import json
import asyncio

from app.db.session import get_db
from app.models.project import (
    CopilotSession, CopilotMessage, Project, 
    PlanVersion, Task, PlanVersionStatus, TaskStatus
)
from app.schemas.project import (
    CopilotChatRequest, CopilotChatResponse, CopilotMessage
)
from app.ai.factory import get_ai_provider

router = APIRouter(prefix="/copilot", tags=["copilot"])

class ChatV2Request(BaseModel):
    message: str
    project_id: Optional[str] = None
    context: str = "default"
    action_type: str = "chat"
    project_info: Optional[Dict[str, Any]] = None
    plan_version_id: Optional[str] = None
    stream: bool = False

PM_SYSTEM_PROMPTS = {
    "overview": """You are a project management AI assistant. Provide a concise overview of the project status, 
    including progress, key metrics, and any urgent items needing attention.""",
    
    "plan": """You are a project planning AI assistant. Your role is to help create and refine project plans.
    Generate actionable task lists with realistic durations. Consider dependencies and milestones.""",
    
    "gantt": """You are a scheduling assistant specializing in Gantt charts and timelines.
    Help visualize project schedules, identify critical paths, and suggest optimal task sequencing.""",
    
    "resource": """You are a resource planning assistant. Estimate resource requirements based on task scope.
    Consider team capacity, skill requirements, and historical project data.""",
    
    "risk": """You are a risk management specialist. Identify potential risks and suggest mitigation strategies.
    Analyze project characteristics for common risk factors.""",
    
    "progress": """You are a progress tracking assistant. Help update task status, identify blockers,
    and forecast completion based on current velocity.""",
    
    "default": """You are an AI Project Management Copilot assistant. Your role is to help project managers with:
    - Creating and managing project plans
    - Task estimation and scheduling
    - Risk assessment and mitigation
    - Resource allocation
    - Timeline planning
    - Gantt chart creation
    - Project status tracking

    Be concise, practical, and action-oriented. Provide actionable advice and specific recommendations."""
}


async def stream_chat_response(provider, full_prompt: str) -> AsyncIterator[str]:
    try:
        async for chunk in provider.chat_with_system_stream(
            "You are a helpful project management assistant.",
            full_prompt
        ):
            yield chunk
    except Exception as e:
        yield f"Error: {str(e)}"


@router.post("/chat-v2")
async def chat_v2(
    request: ChatV2Request,
    db: AsyncSession = Depends(get_db)
):
    try:
        provider = get_ai_provider()
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e)
        )
    
    message = request.message
    context = request.context
    project_info = request.project_info
    
    system_prompt = PM_SYSTEM_PROMPTS.get(context, PM_SYSTEM_PROMPTS["default"])
    
    project_context = ""
    if project_info:
        project_context = f"""
Project Information:
- Name: {project_info.get('name', 'Unknown')}
- Description: {project_info.get('description', 'N/A')}
- Status: {project_info.get('status', 'N/A')}
- Plan Versions: {project_info.get('plan_versions_count', 0)}
"""
    
    full_prompt = f"""{system_prompt}

{project_context}

User Message: {message}

Respond concisely. If generating plans or tasks, return structured output.
"""
    
    if request.stream:
        return StreamingResponse(
            stream_chat_response(provider, full_prompt),
            media_type="text/plain",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            }
        )
    
    result = await provider.chat_with_system(
        "You are a helpful project management assistant.",
        full_prompt
    )
    
    response_content = result["content"]
    
    suggested_actions = []
    action_type_lower = request.action_type.lower()
    
    if action_type_lower == "generate_plan" or "plan" in message.lower():
        suggested_actions = [
            {"type": "generate_plan", "label": "Create Plan Preview", "params": {}},
        ]
    elif action_type_lower == "estimate_resource":
        suggested_actions = [
            {"type": "estimate_resource", "label": "View Resource Estimate", "params": {}},
        ]
    elif action_type_lower == "analyze_risk":
        suggested_actions = [
            {"type": "analyze_risk", "label": "View Risk Analysis", "params": {}},
        ]
    elif action_type_lower == "update_progress":
        suggested_actions = [
            {"type": "update_progress", "label": "Update Task Status", "params": {}},
        ]
    
    return {
        "message": {
            "id": str(UUID(int=0)),
            "content": response_content,
            "model": result.get("model", "unknown"),
            "suggested_actions": suggested_actions,
        },
        "context_update": {
            "refresh_modules": ["overview"] if request.context == "overview" else [request.context],
        }
    }


class AnalyzeRisksRequest(BaseModel):
    project_id: str
    project_description: str = ""
    use_historical: bool = False


class EstimateResourceRequest(BaseModel):
    project_id: str
    task_scope: str
    use_historical: bool = False


@router.post("/analyze-risks")
async def analyze_risks(
    request: AnalyzeRisksRequest,
    db: AsyncSession = Depends(get_db)
):
    """AI-powered risk analysis for a project."""
    try:
        provider = get_ai_provider()
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e)
        )
    
    prompt = f"""Analyze the following project for potential risks and return a JSON response.

Project Description: {request.project_description}

Return ONLY valid JSON in this format:
{{
  "risks": [
    {{
      "name": "Risk name",
      "category": "technical|resource|schedule|external|quality",
      "probability": 0.0-1.0,
      "impact": 0.0-1.0,
      "score": probability * impact,
      "mitigation": "How to mitigate this risk"
    }}
  ],
  "overall_level": "low|medium|high|critical"
}}

Identify at least 5 common project risks. Return ONLY JSON."""

    result = await provider.chat_with_system(
        "You are a risk management specialist.",
        prompt
    )
    
    try:
        content = result["content"].strip()
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0]
        elif "```" in content:
            content = content.split("```")[1].split("```")[0]
        risks_data = json.loads(content.strip())
        return risks_data
    except json.JSONDecodeError:
        return {
            "risks": [
                {"name": "Scope Creep", "category": "schedule", "probability": 0.6, "impact": 0.7, "score": 0.42, "mitigation": "Implement change control process"},
                {"name": "Resource Availability", "category": "resource", "probability": 0.5, "impact": 0.6, "score": 0.3, "mitigation": "Identify backup resources early"},
                {"name": "Technical Complexity", "category": "technical", "probability": 0.4, "impact": 0.7, "score": 0.28, "mitigation": "Technical spike in early phase"},
                {"name": "Timeline Pressure", "category": "schedule", "probability": 0.7, "impact": 0.5, "score": 0.35, "mitigation": "Build buffer into schedule"},
                {"name": "External Dependencies", "category": "external", "probability": 0.5, "impact": 0.6, "score": 0.3, "mitigation": "Identify and monitor external vendors"},
            ],
            "overall_level": "medium"
        }


@router.post("/estimate-resource")
async def estimate_resource(
    request: EstimateResourceRequest,
    db: AsyncSession = Depends(get_db)
):
    """AI-powered resource estimation."""
    try:
        provider = get_ai_provider()
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e)
        )
    
    prompt = f"""Estimate the resources needed for the following task:

Task Scope: {request.task_scope}

Return ONLY valid JSON:
{{
  "estimate": {{
    "days": number,
    "hours": number,
    "team_size": number,
    "confidence": 0.0-1.0
  }},
  "breakdown": [
    {{"task": "task name", "days": number}}
  ]
}}

Consider typical software development velocity. Return ONLY JSON."""

    result = await provider.chat_with_system(
        "You are a resource planning expert.",
        prompt
    )
    
    try:
        content = result["content"].strip()
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0]
        elif "```" in content:
            content = content.split("```")[1].split("```")[0]
        return json.loads(content.strip())
    except json.JSONDecodeError:
        return {
            "estimate": {
                "days": 10,
                "hours": 80,
                "team_size": 2,
                "confidence": 0.7
            },
            "breakdown": [
                {"task": "Development", "days": 6},
                {"task": "Testing", "days": 2},
                {"task": "Review", "days": 2}
            ],
            "based_on": []
        }


@router.get("/context-summary/{project_id}")
async def get_context_summary(
    project_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """Get context summary for a project."""
    result = await db.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    versions_result = await db.execute(
        select(PlanVersion).where(PlanVersion.project_id == project_id)
    )
    versions = versions_result.scalars().all()
    
    total_tasks = 0
    completed_tasks = 0
    in_progress_tasks = 0
    
    for version in versions:
        tasks_result = await db.execute(
            select(Task).where(Task.plan_version_id == version.id)
        )
        tasks = tasks_result.scalars().all()
        total_tasks += len(tasks)
        completed_tasks += sum(1 for t in tasks if t.status == TaskStatus.DONE)
        in_progress_tasks += sum(1 for t in tasks if t.status == TaskStatus.IN_PROGRESS)
    
    progress = (completed_tasks / total_tasks * 100) if total_tasks > 0 else 0
    
    return {
        "project": {
            "id": str(project.id),
            "name": project.name,
            "status": project.status.value if hasattr(project.status, 'value') else project.status,
            "created_at": project.created_at.isoformat() if project.created_at else None,
        },
        "plans": {
            "total_versions": len(versions),
            "latest_version": max([v.version_no for v in versions], default=0),
        },
        "tasks": {
            "total": total_tasks,
            "completed": completed_tasks,
            "in_progress": in_progress_tasks,
            "progress_percent": round(progress, 1),
        }
    }
