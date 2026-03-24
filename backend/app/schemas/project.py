from datetime import date, datetime
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field
from app.models.project import ProjectStatus, PlanVersionStatus, TaskStatus, ExportStatus


# Organization schemas
class OrganizationBase(BaseModel):
    name: str = Field(..., max_length=255)


class OrganizationCreate(OrganizationBase):
    pass


class Organization(OrganizationBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# User schemas
class UserBase(BaseModel):
    email: str = Field(..., max_length=320)
    full_name: str = Field(..., max_length=255)
    role: str = "pm"


class UserCreate(UserBase):
    password: str = Field(..., min_length=8)


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None


class User(UserBase):
    id: UUID
    org_id: UUID
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    user_id: Optional[UUID] = None


# Project schemas
class ProjectBase(BaseModel):
    name: str = Field(..., max_length=255)
    description: Optional[str] = None
    baseline_start: Optional[date] = None
    baseline_end: Optional[date] = None
    budget: Optional[float] = None
    metadata_json: Optional[dict] = None


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[ProjectStatus] = None
    baseline_start: Optional[date] = None
    baseline_end: Optional[date] = None
    budget: Optional[float] = None
    metadata_json: Optional[dict] = None


class Project(ProjectBase):
    id: UUID
    org_id: UUID
    owner_id: UUID
    status: ProjectStatus
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProjectList(BaseModel):
    items: List[Project]
    total: int


# PlanVersion schemas
class PlanVersionBase(BaseModel):
    title: str = Field(..., max_length=255)
    assumptions_json: Optional[dict] = None


class PlanVersionCreate(PlanVersionBase):
    pass


class PlanVersionUpdate(BaseModel):
    title: Optional[str] = None
    status: Optional[PlanVersionStatus] = None
    assumptions_json: Optional[dict] = None


class PlanVersion(PlanVersionBase):
    id: UUID
    project_id: UUID
    version_no: int
    status: PlanVersionStatus
    generated_by: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PlanVersionList(BaseModel):
    items: List[PlanVersion]
    total: int


# Task schemas
class TaskBase(BaseModel):
    name: str = Field(..., max_length=255)
    description: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    duration_days: Optional[int] = None
    percent_complete: int = 0
    assignee_id: Optional[UUID] = None
    is_milestone: bool = False
    sort_order: int = 0
    effort_hours: Optional[float] = None
    parent_task_id: Optional[UUID] = None
    # AI-generated or manual category (Frontend/Backend/Database/etc.)
    category: Optional[str] = Field(None, max_length=50)


class TaskCreate(TaskBase):
    plan_version_id: UUID


class TaskUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    duration_days: Optional[int] = None
    percent_complete: Optional[int] = None
    assignee_id: Optional[UUID] = None
    is_milestone: Optional[bool] = None
    sort_order: Optional[int] = None
    effort_hours: Optional[float] = None
    parent_task_id: Optional[UUID] = None


class Task(TaskBase):
    id: UUID
    plan_version_id: UUID
    status: TaskStatus
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TaskList(BaseModel):
    items: List[Task]
    total: int


# TaskDependency schemas
class TaskDependencyBase(BaseModel):
    predecessor_task_id: UUID
    successor_task_id: UUID
    dependency_type: str = "FS"
    lag_days: int = 0


class TaskDependencyCreate(TaskDependencyBase):
    plan_version_id: UUID


class TaskDependency(TaskDependencyBase):
    id: UUID
    plan_version_id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TaskDependencyList(BaseModel):
    items: List[TaskDependency]
    total: int


# Milestone schemas
class MilestoneBase(BaseModel):
    name: str = Field(..., max_length=255)
    target_date: date
    description: Optional[str] = None
    status: str = "planned"


class MilestoneCreate(MilestoneBase):
    plan_version_id: UUID


class MilestoneUpdate(BaseModel):
    name: Optional[str] = None
    target_date: Optional[date] = None
    description: Optional[str] = None
    status: Optional[str] = None


class Milestone(MilestoneBase):
    id: UUID
    plan_version_id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MilestoneList(BaseModel):
    items: List[Milestone]
    total: int


# Copilot schemas
class CopilotSessionBase(BaseModel):
    title: Optional[str] = None


class CopilotSessionCreate(CopilotSessionBase):
    project_id: UUID


class CopilotSession(CopilotSessionBase):
    id: UUID
    project_id: UUID
    user_id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CopilotMessageBase(BaseModel):
    role: str
    content: str


class CopilotMessageCreate(CopilotMessageBase):
    session_id: UUID
    tool_calls_json: Optional[dict] = None


class CopilotMessage(CopilotMessageBase):
    id: UUID
    session_id: UUID
    model: Optional[str]
    token_usage: Optional[int]
    latency_ms: Optional[int]
    tool_calls_json: Optional[dict]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CopilotChatRequest(BaseModel):
    message: str
    session_id: Optional[UUID] = None


class CopilotChatResponse(BaseModel):
    session_id: UUID
    message: CopilotMessage
    suggested_actions: Optional[List[dict]] = None


class PlanGenerationRequest(BaseModel):
    project_brief: str
    generate_from_history: bool = True


class PlanGenerationResponse(BaseModel):
    plan_version: PlanVersion
    tasks_created: int
    milestones_created: int
    dependencies_created: int
    # Tracking / Gantt-like representation of the generated plan
    tracking_table: Optional["GanttData"] = None


class PlanDecompositionRequest(BaseModel):
    project_id: UUID
    description: str

# Export schemas
class GanttExportRequest(BaseModel):
    format: str = "png"
    title: Optional[str] = None


class GanttExport(BaseModel):
    id: UUID
    plan_version_id: UUID
    requested_by: UUID
    format: str
    status: ExportStatus
    storage_key: Optional[str]
    file_url: Optional[str]
    error_message: Optional[str]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# Gantt data schema
class GanttTaskData(BaseModel):
    id: str
    name: str
    start: Optional[str]
    end: Optional[str]
    progress: int
    dependencies: List[str]
    custom_class: Optional[str] = None


class GanttData(BaseModel):
    tasks: List[GanttTaskData]


# Progress summary
class ProgressSummary(BaseModel):
    total_tasks: int
    completed_tasks: int
    in_progress_tasks: int
    blocked_tasks: int
    todo_tasks: int
    overall_progress: float
    milestones_completed: int
    total_milestones: int


# Risk schemas (for future phases)
class RiskBase(BaseModel):
    category: str
    description: str
    probability: float
    impact: float
    mitigation_plan: Optional[str] = None


class RiskCreate(RiskBase):
    project_id: UUID


class Risk(RiskBase):
    id: UUID
    project_id: UUID
    score: float
    status: str
    owner_id: Optional[UUID]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
