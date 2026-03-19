from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.project import (
    Organization as OrganizationModel,
    PlanVersion as PlanVersionModel,
    PlanVersionStatus,
    Project as ProjectModel,
    ProjectStatus,
    User as UserModel,
)
from app.schemas.project import (
    PlanVersion as PlanVersionSchema,
    PlanVersionCreate,
    PlanVersionList,
    Project as ProjectSchema,
    ProjectCreate,
    ProjectList,
    ProjectUpdate,
)

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post("", response_model=ProjectSchema, status_code=status.HTTP_201_CREATED)
async def create_project(project_in: ProjectCreate, db: AsyncSession = Depends(get_db)):
    try:
        org_result = await db.execute(select(OrganizationModel).limit(1))
        org = org_result.scalar_one_or_none()

        if org is None:
            org = OrganizationModel(name="Default Organization")
            db.add(org)
            await db.flush()

        user_result = await db.execute(select(UserModel).limit(1))
        user = user_result.scalar_one_or_none()

        if user is None:
            user = UserModel(
                email="admin@pmcopilot.local",
                full_name="Admin User",
                hashed_password="admin123",
                org_id=org.id,
            )
            db.add(user)
            await db.flush()

        project = ProjectModel(
            name=project_in.name,
            description=project_in.description,
            baseline_start=project_in.baseline_start,
            baseline_end=project_in.baseline_end,
            budget=project_in.budget,
            metadata_json=project_in.metadata_json,
            org_id=org.id,
            owner_id=user.id,
            status=ProjectStatus.DRAFT,
        )
        db.add(project)
        await db.flush()

        plan_version = PlanVersionModel(
            project_id=project.id,
            version_no=1,
            title="Initial Plan",
            status=PlanVersionStatus.DRAFT,
            generated_by="user",
        )
        db.add(plan_version)

        await db.commit()
        await db.refresh(project)
        return project
    except SQLAlchemyError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create project. Please verify database status.",
        )


@router.get("", response_model=ProjectList)
async def list_projects(
    skip: int = 0,
    limit: int = 20,
    status_filter: Optional[ProjectStatus] = None,
    include_archived: bool = False,
    db: AsyncSession = Depends(get_db),
):
    query = select(ProjectModel).offset(skip).limit(limit)
    
    # Exclude archived projects by default
    if not include_archived:
        query = query.where(ProjectModel.status != ProjectStatus.ARCHIVED)
    
    if status_filter:
        query = query.where(ProjectModel.status == status_filter)

    result = await db.execute(query)
    projects = result.scalars().all()

    count_query = select(func.count(ProjectModel.id))
    if not include_archived:
        count_query = count_query.where(ProjectModel.status != ProjectStatus.ARCHIVED)
    if status_filter:
        count_query = count_query.where(ProjectModel.status == status_filter)

    total_result = await db.execute(count_query)
    total = int(total_result.scalar() or 0)

    return ProjectList(items=list(projects), total=total)


@router.get("/{project_id}", response_model=ProjectSchema)
async def get_project(project_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ProjectModel).where(ProjectModel.id == project_id))
    project = result.scalar_one_or_none()

    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project {project_id} not found",
        )

    return project


@router.patch("/{project_id}", response_model=ProjectSchema)
async def update_project(
    project_id: UUID,
    project_in: ProjectUpdate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ProjectModel).where(ProjectModel.id == project_id))
    project = result.scalar_one_or_none()

    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project {project_id} not found",
        )

    update_data = project_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(project, field, value)

    await db.commit()
    await db.refresh(project)
    return project


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(project_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ProjectModel).where(ProjectModel.id == project_id))
    project = result.scalar_one_or_none()

    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project {project_id} not found",
        )

    project.status = ProjectStatus.ARCHIVED
    await db.commit()


@router.post("/{project_id}/plan-versions", response_model=PlanVersionSchema, status_code=status.HTTP_201_CREATED)
async def create_plan_version(
    project_id: UUID,
    plan_in: PlanVersionCreate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ProjectModel).where(ProjectModel.id == project_id))
    project = result.scalar_one_or_none()

    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project {project_id} not found",
        )

    version_result = await db.execute(
        select(func.max(PlanVersionModel.version_no)).where(PlanVersionModel.project_id == project_id)
    )
    max_version = version_result.scalar() or 0

    plan_version = PlanVersionModel(
        project_id=project_id,
        version_no=max_version + 1,
        title=plan_in.title,
        assumptions_json=plan_in.assumptions_json,
        generated_by="user",
    )
    db.add(plan_version)
    await db.commit()
    await db.refresh(plan_version)
    return plan_version


@router.get("/{project_id}/plan-versions", response_model=PlanVersionList)
async def list_plan_versions(project_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(PlanVersionModel)
        .where(PlanVersionModel.project_id == project_id)
        .order_by(PlanVersionModel.version_no.desc())
    )
    plan_versions = result.scalars().all()

    return PlanVersionList(items=list(plan_versions), total=len(plan_versions))


@router.get("/{project_id}/plan-versions/{version_id}", response_model=PlanVersionSchema)
async def get_plan_version(project_id: UUID, version_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(PlanVersionModel).where(
            PlanVersionModel.id == version_id,
            PlanVersionModel.project_id == project_id,
        )
    )
    plan_version = result.scalar_one_or_none()

    if plan_version is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Plan version {version_id} not found",
        )

    return plan_version


@router.post("/{project_id}/plan-versions/{version_id}/publish", response_model=PlanVersionSchema)
async def publish_plan_version(project_id: UUID, version_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(PlanVersionModel).where(
            PlanVersionModel.id == version_id,
            PlanVersionModel.project_id == project_id,
        )
    )
    plan_version = result.scalar_one_or_none()

    if plan_version is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Plan version {version_id} not found",
        )

    if plan_version.status == PlanVersionStatus.PUBLISHED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Plan version is already published",
        )

    await db.execute(
        PlanVersionModel.__table__.update()
        .where(PlanVersionModel.project_id == project_id)
        .where(PlanVersionModel.status == PlanVersionStatus.PUBLISHED)
        .values(status=PlanVersionStatus.SUPERSEDED)
    )

    plan_version.status = PlanVersionStatus.PUBLISHED
    await db.commit()
    await db.refresh(plan_version)
    return plan_version
