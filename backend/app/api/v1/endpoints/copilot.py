from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID
from datetime import datetime, timedelta
from typing import List, Optional
import json

from app.db.session import get_db
from app.models.project import (
    CopilotSession, CopilotMessage, Project, 
    PlanVersion, Task, PlanVersionStatus
)
from app.schemas.project import (
    CopilotSessionCreate, CopilotSession,
    CopilotChatRequest, CopilotChatResponse, CopilotMessage,
    PlanGenerationRequest, PlanGenerationResponse, PlanDecompositionRequest
)
from app.schemas.project import GanttData, GanttTaskData
from app.ai.factory import get_ai_provider

router = APIRouter(prefix="/copilot", tags=["copilot"])

PM_SYSTEM_PROMPT = """You are an AI Project Management Copilot assistant. Your role is to help project managers with:
- Creating and managing project plans
- Task estimation and scheduling
- Risk assessment and mitigation
- Resource allocation
- Timeline planning
- Gantt chart creation
- Project status tracking

Be concise, practical, and action-oriented. When users ask about project tasks, provide actionable advice and specific recommendations. If they mention "UI Fix Validation" or similar tasks, help them break it down into actionable steps with realistic estimates."""


@router.post("/sessions", response_model=CopilotSession, status_code=status.HTTP_201_CREATED)
async def create_session(
    session_in: CopilotSessionCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new copilot session for a project."""
    # Verify project exists
    result = await db.execute(
        select(Project).where(Project.id == session_in.project_id)
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project {session_in.project_id} not found"
        )
    
    # Get default user
    user_result = await db.execute(select(Project).limit(1))
    # For now, create session without user auth
    
    session = CopilotSession(
        project_id=session_in.project_id,
        user_id=project.owner_id,
        title=session_in.title or f"Session for {project.name}"
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return session


@router.post("/chat")
async def chat(
    request: CopilotChatRequest,
    db: AsyncSession = Depends(get_db)
):
    """Send a message to the copilot and get a response."""
    try:
        provider = get_ai_provider()
        result = await provider.chat_with_system(PM_SYSTEM_PROMPT, request.message)
        response_content = result["content"]
        
        if result.get("error") == "not_configured":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=response_content
            )
        
        if result.get("error"):
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=response_content
            )
        
        session_id = UUID("00000000-0000-0000-0000-000000000000")
        
        if request.session_id:
            session_result = await db.execute(
                select(CopilotSession).where(CopilotSession.id == request.session_id)
            )
            session = session_result.scalar_one_or_none()
            if session:
                session_id = session.id
                user_message = CopilotMessage(
                    session_id=session.id,
                    role="user",
                    content=request.message
                )
                db.add(user_message)
                
                assistant_message = CopilotMessage(
                    session_id=session.id,
                    role="assistant",
                    content=response_content,
                    model=result.get("model", "unknown")
                )
                db.add(assistant_message)
                await db.commit()
        
        return {
            "session_id": str(session_id),
            "message": {
                "id": str(UUID(int=0)),
                "session_id": str(session_id),
                "role": "assistant",
                "content": response_content,
                "model": result.get("model", "unknown"),
                "created_at": datetime.utcnow().isoformat()
            },
            "suggested_actions": get_suggested_actions(request.message)
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Internal error: {str(e)}"
        )


@router.get("/sessions/{session_id}/messages")
async def get_messages(
    session_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """Get all messages in a session."""
    result = await db.execute(
        select(CopilotMessage)
        .where(CopilotMessage.session_id == session_id)
        .order_by(CopilotMessage.created_at)
    )
    messages = result.scalars().all()
    return {"items": list(messages), "total": len(messages)}


@router.post("/generate-plan", response_model=PlanGenerationResponse)
async def generate_plan(
    request: PlanGenerationRequest,
    db: AsyncSession = Depends(get_db)
):
    """Generate a project plan based on a brief using AI."""
    result = await db.execute(
        select(Project).order_by(Project.created_at.desc()).limit(1)
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=404, detail="No project found")
    
    version_result = await db.execute(
        select(PlanVersion).where(PlanVersion.project_id == project.id)
    )
    versions = version_result.scalars().all()
    next_version = max([v.version_no for v in versions], default=0) + 1
    
    provider = get_ai_provider()
    
    plan_prompt = f"""Based on the following project brief, generate a detailed project plan with tasks. 
Return your response as a JSON array of task objects with keys: name, duration_days, sort_order.

Project Brief: {request.project_brief}
Project Name: {project.name}

Respond ONLY with valid JSON in this format:
[
  {{"name": "Task 1", "duration_days": 5, "sort_order": 0}},
  {{"name": "Task 2", "duration_days": 3, "sort_order": 1}}
]"""

    ai_result = await provider.chat_with_system(
        "You are a project planning assistant. Return ONLY valid JSON.", 
        plan_prompt
    )
    
    tasks_data = []
    try:
        content = ai_result["content"].strip()
        if content.startswith("```json"):
            content = content[7:]
        if content.startswith("```"):
            content = content[3:]
        if content.endswith("```"):
            content = content[:-3]
        tasks_data = json.loads(content.strip())
    except (json.JSONDecodeError, KeyError):
        tasks_data = [
            {"name": "Project Kickoff", "duration_days": 1, "sort_order": 0},
            {"name": "Requirements Gathering", "duration_days": 5, "sort_order": 1},
            {"name": "Design Phase", "duration_days": 7, "sort_order": 2},
            {"name": "Development Phase", "duration_days": 14, "sort_order": 3},
            {"name": "Testing", "duration_days": 7, "sort_order": 4},
            {"name": "Deployment", "duration_days": 2, "sort_order": 5},
        ]
    
    plan_version = PlanVersion(
        project_id=project.id,
        version_no=next_version,
        title=f"AI Generated Plan v{next_version}",
        generated_by="copilot",
        assumptions_json={"project_brief": request.project_brief, "model": ai_result.get("model", "unknown")}
    )
    db.add(plan_version)
    await db.flush()
    
    tasks_created = 0
    current_date = datetime.utcnow().date()
    
    for task_data in sorted(tasks_data, key=lambda x: x.get("sort_order", 0)):
        duration = task_data.get("duration_days", 5)
        start_date = current_date
        end_date = start_date + timedelta(days=duration)
        
        task = Task(
            plan_version_id=plan_version.id,
            name=task_data["name"],
            duration_days=duration,
            sort_order=task_data.get("sort_order", tasks_created),
            category=task_data.get("category"),
            start_date=start_date,
            end_date=end_date
        )
        db.add(task)
        current_date = end_date
        tasks_created += 1
    
    await db.commit()
    await db.refresh(plan_version)
    
    # Build a simple tracking table for frontend Gantt/tracking views
    tracking = None
    try:
        result_tasks = await db.execute(
            select(Task).where(Task.plan_version_id == plan_version.id).order_by(Task.sort_order)
        )
        tasks_list = result_tasks.scalars().all()
        gantt_tasks: list[GanttTaskData] = []
        for t in tasks_list:
            gantt_tasks.append(
                GanttTaskData(
                    id=str(t.id),
                    name=t.name,
                    start=t.start_date.isoformat() if t.start_date else None,
                    end=t.end_date.isoformat() if t.end_date else None,
                    progress=t.percent_complete or 0,
                    dependencies=[],
                )
            )
        tracking = GanttData(tasks=gantt_tasks)
    except Exception:
        tracking = None

    return PlanGenerationResponse(
        plan_version=plan_version,
        tasks_created=tasks_created,
        milestones_created=0,
        dependencies_created=0,
        tracking_table=tracking
    )


@router.post("/decompose-requirements", response_model=PlanGenerationResponse)
async def decompose_requirements(
    request: PlanDecompositionRequest,
    db: AsyncSession = Depends(get_db)
):
    """Decompose a simple business requirement into actionable development tasks using AI."""
    # Validate project
    result = await db.execute(
        select(Project).where(Project.id == request.project_id)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    # Determine next version
    version_result = await db.execute(
        select(PlanVersion).where(PlanVersion.project_id == project.id)
    )
    versions = version_result.scalars().all()
    next_version = max([v.version_no for v in versions], default=0) + 1

    provider = get_ai_provider()

    plan_prompt = (
        f"Decompose the following project requirement into a set of development tasks across Frontend, Backend, and Database. "
        f"For each task provide: name, duration_days, category. Return JSON array of objects with fields: name, duration_days, category, sort_order.\n\n"
        f"Project Brief: {request.description}\n"
        f"Project Name: {project.name}\n"
        f"Respond ONLY with valid JSON."
    )

    ai_result = await provider.chat_with_system(
        "You are a software planning assistant. Return ONLY valid JSON.", plan_prompt
    )

    tasks_data = []
    try:
        content = ai_result["content"].strip()
        if content.startswith("```json"):
            content = content[7:]
        if content.startswith("```"):
            content = content[3:]
        if content.endswith("```"):
            content = content[:-3]
        tasks_data = json.loads(content.strip())
    except (json.JSONDecodeError, KeyError):
        tasks_data = [
            {"name": "Kickoff", "duration_days": 1, "category": "Frontend", "sort_order": 0},
            {"name": "API Layer", "duration_days": 3, "category": "Backend", "sort_order": 1},
            {"name": "Database Schema", "duration_days": 2, "category": "Database", "sort_order": 2},
        ]

    plan_version = PlanVersion(
        project_id=project.id,
        version_no=next_version,
        title=f"AI Decomposed Plan v{next_version}",
        generated_by="copilot",
        assumptions_json={"project_description": request.description, "model": ai_result.get("model", "unknown")}
    )
    db.add(plan_version)
    await db.flush()

    tasks_created = 0
    current_date = datetime.utcnow().date()

    for task_data in sorted(tasks_data, key=lambda x: x.get("sort_order", 0)):
        duration = task_data.get("duration_days", 3)
        start_date = current_date
        end_date = start_date + timedelta(days=duration)
        task = Task(
            plan_version_id=plan_version.id,
            name=task_data["name"],
            duration_days=duration,
            sort_order=task_data.get("sort_order", tasks_created),
            category=task_data.get("category"),
            start_date=start_date,
            end_date=end_date
        )
        db.add(task)
        current_date = end_date
        tasks_created += 1

    await db.commit()
    await db.refresh(plan_version)

    tracking = None
    try:
        result_tasks = await db.execute(select(Task).where(Task.plan_version_id == plan_version.id).order_by(Task.sort_order))
        tasks_list = result_tasks.scalars().all()
        gantt_tasks = []
        for t in tasks_list:
            gantt_tasks.append(
                GanttTaskData(
                    id=str(t.id),
                    name=t.name,
                    start=t.start_date.isoformat() if t.start_date else None,
                    end=t.end_date.isoformat() if t.end_date else None,
                    progress=t.percent_complete or 0,
                    dependencies=[],
                )
            )
        tracking = GanttData(tasks=gantt_tasks)
    except Exception:
        tracking = None

    return PlanGenerationResponse(
        plan_version=plan_version,
        tasks_created=tasks_created,
        milestones_created=0,
        dependencies_created=0,
        tracking_table=tracking
    )
@router.post("/generate-structured-plan")
async def generate_structured_plan(
    context: dict,
    db: AsyncSession = Depends(get_db)
):
    """Generate a structured plan from conversation context using AI."""
    try:
        result = await db.execute(
            select(Project).order_by(Project.created_at.desc()).limit(1)
        )
        project = result.scalar_one_or_none()
        
        context_text = context.get("context", "")
        
        provider = get_ai_provider()
        
        prompt = f"""Based on the following conversation, generate a structured project plan with tasks.
Return ONLY valid JSON with a 'tasks' array. Each task should have: name, duration_days (in days), sort_order.

Conversation:
{context_text}

Project: {project.name if project else 'Unknown'}

JSON format:
{{"tasks": [
  {{"name": "Task name", "duration_days": 5, "sort_order": 0}},
  ...
]}}

Return ONLY JSON, no other text."""

        ai_result = await provider.chat_with_system(
            "You are a project planning assistant. Return ONLY valid JSON.",
            prompt
        )
        
        content = ai_result["content"].strip()
        if content.startswith("```json"):
            content = content[7:]
        if content.startswith("```"):
            content = content[3:]
        if content.endswith("```"):
            content = content[:-3]
        
        tasks_data = json.loads(content.strip())
        
        return {"tasks": tasks_data.get("tasks", [])}
        
    except json.JSONDecodeError:
        return {"tasks": [
            {"name": "Project Kickoff", "duration_days": 1, "sort_order": 0},
            {"name": "Requirements Gathering", "duration_days": 3, "sort_order": 1},
            {"name": "Design Phase", "duration_days": 5, "sort_order": 2},
            {"name": "Implementation", "duration_days": 10, "sort_order": 3},
            {"name": "Testing", "duration_days": 3, "sort_order": 4},
            {"name": "Deployment", "duration_days": 1, "sort_order": 5},
        ]}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate plan: {str(e)}"
        )


def get_suggested_actions(message: str) -> List[dict]:
    """Get suggested actions based on message."""
    message_lower = message.lower()
    actions = []
    
    if "plan" in message_lower:
        actions = [
            {"label": "Generate Plan", "action": "generate_plan"},
            {"label": "View Templates", "action": "view_templates"}
        ]
    elif "risk" in message_lower:
        actions = [
            {"label": "Analyze Risks", "action": "analyze_risks"},
            {"label": "View Risk History", "action": "view_risk_history"}
        ]
    
    return actions
