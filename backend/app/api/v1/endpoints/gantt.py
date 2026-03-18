from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID

from app.db.session import get_db
from app.models.project import PlanVersion, Task, TaskDependency, GanttExportArtifact, ExportStatus
from app.schemas.project import GanttData, GanttTaskData, GanttExport, GanttExportRequest

router = APIRouter(prefix="/plan-versions/{plan_version_id}", tags=["gantt"])


@router.get("/gantt", response_model=GanttData)
async def get_gantt_data(
    plan_version_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """Get Gantt chart data for a plan version."""
    # Get plan version
    result = await db.execute(
        select(PlanVersion).where(PlanVersion.id == plan_version_id)
    )
    plan_version = result.scalar_one_or_none()
    
    if not plan_version:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Plan version {plan_version_id} not found"
        )
    
    # Get tasks
    tasks_result = await db.execute(
        select(Task).where(Task.plan_version_id == plan_version_id)
    )
    tasks = tasks_result.scalars().all()
    
    # Get dependencies
    deps_result = await db.execute(
        select(TaskDependency).where(TaskDependency.plan_version_id == plan_version_id)
    )
    dependencies = deps_result.scalars().all()
    
    # Build Gantt data
    task_map = {str(t.id): t.name for t in tasks}
    
    gantt_tasks = []
    for task in tasks:
        deps = [str(d.predecessor_task_id) for d in dependencies if d.successor_task_id == task.id]
        
        gantt_tasks.append(GanttTaskData(
            id=str(task.id),
            name=task.name,
            start=task.start_date.isoformat() if task.start_date else None,
            end=task.end_date.isoformat() if task.end_date else None,
            progress=task.percent_complete,
            dependencies=deps,
            custom_class="task-milestone" if task.is_milestone else None
        ))
    
    return GanttData(tasks=gantt_tasks)


@router.post("/gantt/export", response_model=GanttExport, status_code=status.HTTP_201_CREATED)
async def export_gantt(
    plan_version_id: UUID,
    request: GanttExportRequest,
    db: AsyncSession = Depends(get_db)
):
    """Export Gantt chart as PNG or PDF."""
    # Verify plan version exists
    result = await db.execute(
        select(PlanVersion).where(PlanVersion.id == plan_version_id)
    )
    plan_version = result.scalar_one_or_none()
    
    if not plan_version:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Plan version {plan_version_id} not found"
        )
    
    # Get default user
    user_result = await db.execute(select(PlanVersion).limit(1))
    
    # Create export record
    export = GanttExportArtifact(
        plan_version_id=plan_version_id,
        requested_by=plan_version.project.owner_id if plan_version.project else UUID("00000000-0000-0000-0000-000000000001"),
        format=request.format,
        status=ExportStatus.QUEUED
    )
    db.add(export)
    await db.commit()
    await db.refresh(export)
    
    # In production, this would queue a background job to generate the export
    # For MVP, mark as completed immediately with placeholder
    export.status = ExportStatus.COMPLETED
    export.storage_key = f"exports/{plan_version_id}/{export.id}.{request.format}"
    export.file_url = f"/api/v1/exports/{export.id}/download"
    await db.commit()
    
    return export


@router.get("/gantt/export/{export_id}", response_model=GanttExport)
async def get_export_status(
    plan_version_id: UUID,
    export_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """Get export status."""
    result = await db.execute(
        select(GanttExportArtifact).where(GanttExportArtifact.id == export_id)
    )
    export = result.scalar_one_or_none()
    
    if not export:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Export {export_id} not found"
        )
    
    return export
