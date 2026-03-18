from fastapi import APIRouter
from app.api.v1.endpoints import projects, tasks, copilot, gantt

api_router = APIRouter()

api_router.include_router(projects.router)
api_router.include_router(tasks.router)
api_router.include_router(copilot.router)
api_router.include_router(gantt.router)
