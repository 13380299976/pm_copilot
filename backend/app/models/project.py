import enum
import uuid
from datetime import datetime, date
from typing import Optional, Union
from sqlalchemy import (
    String, Text, DateTime, Date, Integer, Boolean, ForeignKey,
    UniqueConstraint, CheckConstraint, Enum, Index, Numeric, JSON, UUID
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.session import Base


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), 
        default=datetime.utcnow, 
        nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), 
        default=datetime.utcnow, 
        onupdate=datetime.utcnow, 
        nullable=False
    )


class ProjectStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class PlanVersionStatus(str, enum.Enum):
    DRAFT = "draft"
    PUBLISHED = "published"
    SUPERSEDED = "superseded"


class TaskStatus(str, enum.Enum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    BLOCKED = "blocked"
    DONE = "done"


class ExportStatus(str, enum.Enum):
    QUEUED = "queued"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class Organization(Base, TimestampMixin):
    __tablename__ = "organizations"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    
    users = relationship("User", back_populates="organization")
    projects = relationship("Project", back_populates="organization")


class User(Base, TimestampMixin):
    __tablename__ = "users"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    org_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id"), 
        nullable=False, 
        index=True
    )
    email: Mapped[str] = mapped_column(String(320), nullable=False, unique=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    hashed_password: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    role: Mapped[str] = mapped_column(String(50), default="pm", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    
    organization = relationship("Organization", back_populates="users")
    owned_projects = relationship("Project", back_populates="owner")
    assigned_tasks = relationship("Task", back_populates="assignee")


class Project(Base, TimestampMixin):
    __tablename__ = "projects"
    __table_args__ = (
        Index("ix_projects_org_status", "org_id", "status"),
    )
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    org_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("organizations.id"), 
        nullable=False, 
        index=True
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id"), 
        nullable=False, 
        index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[ProjectStatus] = mapped_column(
        Enum(ProjectStatus), 
        default=ProjectStatus.DRAFT, 
        nullable=False
    )
    baseline_start: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    baseline_end: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    budget: Mapped[Optional[float]] = mapped_column(Numeric(12, 2), nullable=True)
    metadata_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    organization = relationship("Organization", back_populates="projects")
    owner = relationship("User", back_populates="owned_projects")
    plan_versions = relationship("PlanVersion", back_populates="project", cascade="all, delete-orphan")
    copilot_sessions = relationship("CopilotSession", back_populates="project", cascade="all, delete-orphan")


class PlanVersion(Base, TimestampMixin):
    __tablename__ = "plan_versions"
    __table_args__ = (
        UniqueConstraint("project_id", "version_no", name="uq_plan_version_per_project"),
    )
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id"), 
        nullable=False, 
        index=True
    )
    version_no: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[PlanVersionStatus] = mapped_column(
        Enum(PlanVersionStatus), 
        default=PlanVersionStatus.DRAFT, 
        nullable=False
    )
    generated_by: Mapped[str] = mapped_column(
        String(30), 
        default="user", 
        nullable=False
    )
    assumptions_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    project = relationship("Project", back_populates="plan_versions")
    tasks = relationship("Task", back_populates="plan_version", cascade="all, delete-orphan")
    milestones = relationship("Milestone", back_populates="plan_version", cascade="all, delete-orphan")
    dependencies = relationship("TaskDependency", back_populates="plan_version", cascade="all, delete-orphan")


class Task(Base, TimestampMixin):
    __tablename__ = "tasks"
    __table_args__ = (
        CheckConstraint(
            "percent_complete >= 0 AND percent_complete <= 100", 
            name="ck_task_percent_range"
        ),
        CheckConstraint(
            "(start_date IS NULL OR end_date IS NULL) OR start_date <= end_date", 
            name="ck_task_dates_valid"
        ),
        Index("ix_tasks_plan_dates", "plan_version_id", "start_date", "end_date"),
    )
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    plan_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("plan_versions.id"), 
        nullable=False, 
        index=True
    )
    parent_task_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("tasks.id"), 
        nullable=True, 
        index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[TaskStatus] = mapped_column(
        Enum(TaskStatus), 
        default=TaskStatus.TODO, 
        nullable=False
    )
    start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    duration_days: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    percent_complete: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    assignee_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("users.id"), 
        nullable=True, 
        index=True
    )
    is_milestone: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    effort_hours: Mapped[Optional[float]] = mapped_column(Numeric(8, 2), nullable=True)
    # AI/plan related categorization
    category: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    
    plan_version = relationship("PlanVersion", back_populates="tasks")
    parent_task = relationship("Task", remote_side=[id], back_populates="subtasks")
    subtasks = relationship("Task", back_populates="parent_task")
    assignee = relationship("User", back_populates="assigned_tasks")


class TaskDependency(Base, TimestampMixin):
    __tablename__ = "task_dependencies"
    __table_args__ = (
        UniqueConstraint(
            "predecessor_task_id", 
            "successor_task_id", 
            name="uq_task_dependency_edge"
        ),
        CheckConstraint(
            "predecessor_task_id <> successor_task_id", 
            name="ck_no_self_dependency"
        ),
    )
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    plan_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("plan_versions.id"), 
        nullable=False, 
        index=True
    )
    predecessor_task_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("tasks.id"), 
        nullable=False, 
        index=True
    )
    successor_task_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("tasks.id"), 
        nullable=False, 
        index=True
    )
    dependency_type: Mapped[str] = mapped_column(String(4), default="FS", nullable=False)
    lag_days: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    
    plan_version = relationship("PlanVersion", back_populates="dependencies")


class Milestone(Base, TimestampMixin):
    __tablename__ = "milestones"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    plan_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("plan_versions.id"), 
        nullable=False, 
        index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    target_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="planned", nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    plan_version = relationship("PlanVersion", back_populates="milestones")


class CopilotSession(Base, TimestampMixin):
    __tablename__ = "copilot_sessions"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id"), 
        nullable=False, 
        index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id"), 
        nullable=False, 
        index=True
    )
    title: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    project = relationship("Project", back_populates="copilot_sessions")
    messages = relationship("CopilotMessage", back_populates="session", cascade="all, delete-orphan")


class CopilotMessage(Base, TimestampMixin):
    __tablename__ = "copilot_messages"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("copilot_sessions.id"), 
        nullable=False, 
        index=True
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    model: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    token_usage: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    latency_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    tool_calls_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    session = relationship("CopilotSession", back_populates="messages")
    feedback = relationship("CopilotFeedback", back_populates="message", uselist=False)


class CopilotFeedback(Base, TimestampMixin):
    __tablename__ = "copilot_feedback"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    message_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("copilot_messages.id"), 
        nullable=False, 
        unique=True
    )
    accepted: Mapped[bool] = mapped_column(Boolean, nullable=False)
    edited: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    rating: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    message = relationship("CopilotMessage", back_populates="feedback")


class GanttExportArtifact(Base, TimestampMixin):
    __tablename__ = "gantt_exports"
    
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    plan_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("plan_versions.id"), 
        nullable=False, 
        index=True
    )
    requested_by: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id"), 
        nullable=False, 
        index=True
    )
    format: Mapped[str] = mapped_column(String(10), default="png", nullable=False)
    status: Mapped[ExportStatus] = mapped_column(
        Enum(ExportStatus), 
        default=ExportStatus.QUEUED, 
        nullable=False
    )
    storage_key: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    file_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
