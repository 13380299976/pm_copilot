from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from uuid import UUID
from datetime import date

from app.db.session import get_db
from app.models.project import Task as TaskModel, TaskDependency, TaskStatus
from app.schemas.project import (
    TaskCreate, TaskUpdate, Task as TaskSchema, TaskList,
    TaskDependencyCreate, TaskDependency, TaskDependencyList
)

router = APIRouter(prefix="/plan-versions/{plan_version_id}/tasks", tags=["tasks"])


@router.post("", response_model=TaskSchema, status_code=status.HTTP_201_CREATED)
async def create_task(
    plan_version_id: UUID,
    task_in: TaskCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new task in a plan version."""
    task = TaskModel(
        plan_version_id=plan_version_id,
        name=task_in.name,
        description=task_in.description,
        status=task_in.status or TaskStatus.TODO,
        start_date=task_in.start_date,
        end_date=task_in.end_date,
        duration_days=task_in.duration_days,
        percent_complete=task_in.percent_complete,
        assignee_id=task_in.assignee_id,
        is_milestone=task_in.is_milestone,
        sort_order=task_in.sort_order,
        effort_hours=task_in.effort_hours,
        parent_task_id=task_in.parent_task_id
    )
    db.add(task)
    await db.commit()
    await db.refresh(task)
    return task


@router.get("", response_model=TaskList)
async def list_tasks(
    plan_version_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """List all tasks in a plan version."""
    result = await db.execute(
        select(TaskModel)
        .where(TaskModel.plan_version_id == plan_version_id)
        .order_by(TaskModel.sort_order)
    )
    tasks = result.scalars().all()
    return TaskList(items=list(tasks), total=len(tasks))


@router.get("/{task_id}", response_model=TaskSchema)
async def get_task(
    plan_version_id: UUID,
    task_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific task."""
    result = await db.execute(
        select(TaskModel).where(
            TaskModel.id == task_id,
            TaskModel.plan_version_id == plan_version_id
        )
    )
    task = result.scalar_one_or_none()
    
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Task {task_id} not found"
        )
    
    return task


@router.patch("/{task_id}", response_model=TaskSchema)
async def update_task(
    plan_version_id: UUID,
    task_id: UUID,
    task_in: TaskUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update a task."""
    result = await db.execute(
        select(TaskModel).where(
            TaskModel.id == task_id,
            TaskModel.plan_version_id == plan_version_id
        )
    )
    task = result.scalar_one_or_none()
    
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Task {task_id} not found"
        )
    
    update_data = task_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(task, field, value)
    
    await db.commit()
    await db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_task(
    plan_version_id: UUID,
    task_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """Delete a task."""
    result = await db.execute(
        select(TaskModel).where(
            TaskModel.id == task_id,
            TaskModel.plan_version_id == plan_version_id
        )
    )
    task = result.scalar_one_or_none()
    
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Task {task_id} not found"
        )
    
    await db.delete(task)
    await db.commit()


# Task Dependencies
dependencies_router = APIRouter(prefix="/{plan_version_id}/dependencies", tags=["dependencies"])


@dependencies_router.post("", response_model=TaskDependency, status_code=status.HTTP_201_CREATED)
async def create_dependency(
    plan_version_id: UUID,
    dep_in: TaskDependencyCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a task dependency."""
    # Verify both tasks exist
    result = await db.execute(
        select(Task).where(Task.id == dep_in.predecessor_task_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Predecessor task not found")
    
    result = await db.execute(
        select(Task).where(Task.id == dep_in.successor_task_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Successor task not found")
    
    dependency = TaskDependency(
        plan_version_id=plan_version_id,
        predecessor_task_id=dep_in.predecessor_task_id,
        successor_task_id=dep_in.successor_task_id,
        dependency_type=dep_in.dependency_type,
        lag_days=dep_in.lag_days
    )
    db.add(dependency)
    await db.commit()
    await db.refresh(dependency)
    return dependency


@dependencies_router.get("", response_model=TaskDependencyList)
async def list_dependencies(
    plan_version_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """List all dependencies in a plan version."""
    result = await db.execute(
        select(TaskDependency).where(TaskDependency.plan_version_id == plan_version_id)
    )
    deps = result.scalars().all()
    return TaskDependencyList(items=list(deps), total=len(deps))


@dependencies_router.delete("/{dependency_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_dependency(
    plan_version_id: UUID,
    dependency_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """Delete a task dependency."""
    result = await db.execute(
        select(TaskDependency).where(
            TaskDependency.id == dependency_id,
            TaskDependency.plan_version_id == plan_version_id
        )
    )
    dep = result.scalar_one_or_none()
    
    if not dep:
        raise HTTPException(status_code=404, detail="Dependency not found")
    
    await db.delete(dep)
    await db.commit()
