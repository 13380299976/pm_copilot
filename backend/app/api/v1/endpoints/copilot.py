from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID
from datetime import datetime
from typing import List
import json

from app.db.session import get_db
from app.models.project import (
    CopilotSession, CopilotMessage, Project, 
    PlanVersion, Task, PlanVersionStatus
)
from app.schemas.project import (
    CopilotSessionCreate, CopilotSession,
    CopilotChatRequest, CopilotChatResponse, CopilotMessage,
    PlanGenerationRequest, PlanGenerationResponse
)

router = APIRouter(prefix="/copilot", tags=["copilot"])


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


@router.post("/chat", response_model=CopilotChatResponse)
async def chat(
    request: CopilotChatRequest,
    db: AsyncSession = Depends(get_db)
):
    """Send a message to the copilot and get a response."""
    # Get or create session
    if request.session_id:
        result = await db.execute(
            select(CopilotSession).where(CopilotSession.id == request.session_id)
        )
        session = result.scalar_one_or_none()
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")
    else:
        # Create new session - need project_id, but we don't have it here
        # For MVP, create a basic response
        pass
    
    # Save user message
    user_message = CopilotMessage(
        session_id=session.id,
        role="user",
        content=request.message
    )
    db.add(user_message)
    
    # Generate response (placeholder - will be replaced with actual AI integration)
    response_content = generate_copilot_response(request.message)
    
    assistant_message = CopilotMessage(
        session_id=session.id,
        role="assistant",
        content=response_content,
        model="gpt-4"
    )
    db.add(assistant_message)
    await db.commit()
    await db.refresh(assistant_message)
    
    return CopilotChatResponse(
        session_id=session.id,
        message=assistant_message,
        suggested_actions=get_suggested_actions(request.message)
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
    """Generate a project plan based on a brief."""
    # This would use AI to generate tasks from the brief
    # For MVP, return a simple example
    
    # Get project (should be passed in request in real implementation)
    result = await db.execute(
        select(Project).order_by(Project.created_at.desc()).limit(1)
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=404, detail="No project found")
    
    # Get next version number
    version_result = await db.execute(
        select(PlanVersion).where(PlanVersion.project_id == project.id)
    )
    versions = version_result.scalars().all()
    next_version = max([v.version_no for v in versions], default=0) + 1
    
    # Create new plan version
    plan_version = PlanVersion(
        project_id=project.id,
        version_no=next_version,
        title=f"AI Generated Plan v{next_version}",
        generated_by="copilot",
        assumptions_json={"project_brief": request.project_brief}
    )
    db.add(plan_version)
    await db.flush()
    
    # Generate sample tasks (in production, this would be AI-generated)
    tasks_data = [
        {"name": "Project Kickoff", "duration_days": 1, "sort_order": 0},
        {"name": "Requirements Gathering", "duration_days": 5, "sort_order": 1},
        {"name": "Design Phase", "duration_days": 7, "sort_order": 2},
        {"name": "Development Phase 1", "duration_days": 14, "sort_order": 3},
        {"name": "Testing", "duration_days": 7, "sort_order": 4},
        {"name": "Deployment", "duration_days": 2, "sort_order": 5},
        {"name": "Project Closure", "duration_days": 1, "sort_order": 6},
    ]
    
    tasks_created = 0
    for task_data in tasks_data:
        task = Task(
            plan_version_id=plan_version.id,
            name=task_data["name"],
            duration_days=task_data["duration_days"],
            sort_order=task_data["sort_order"]
        )
        db.add(task)
        tasks_created += 1
    
    await db.commit()
    await db.refresh(plan_version)
    
    return PlanGenerationResponse(
        plan_version=plan_version,
        tasks_created=tasks_created,
        milestones_created=0,
        dependencies_created=0
    )


def generate_copilot_response(message: str) -> str:
    """Generate a copilot response (placeholder)."""
    message_lower = message.lower()
    
    if "plan" in message_lower or "task" in message_lower:
        return (
            "I can help you create a project plan! Please provide more details about:\n"
            "- Project scope and objectives\n"
            "- Team size and skills\n"
            "- Timeline requirements\n"
            "- Key milestones\n\n"
            "Or I can generate a draft plan based on your project brief."
        )
    elif "risk" in message_lower:
        return (
            "I can help you identify and assess project risks. To provide accurate risk analysis, "
            "I need to understand:\n"
            "- Project type and complexity\n"
            "- Historical project data\n"
            "- Team experience\n"
            "- External dependencies"
        )
    elif "resource" in message_lower or "estimate" in message_lower:
        return (
            "For resource estimation, I'll analyze your historical project data to provide "
            "accurate estimates. Please ensure you have:\n"
            "- Previous project data imported\n"
            "- Team skill matrix defined\n"
            "- Scope clearly documented"
        )
    else:
        return (
            "I'm your Project Management Copilot. I can help you with:\n"
            "- Creating project plans and schedules\n"
            "- Generating Gantt charts\n"
            "- Estimating resources based on historical data\n"
            "- Identifying and assessing risks\n"
            "- Tracking project progress\n\n"
            "What would you like help with?"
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
