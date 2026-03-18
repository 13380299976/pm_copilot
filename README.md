# Project Management Copilot

AI-powered project management assistant that helps project managers with planning, resource estimation, and risk management.

## Tech Stack

- **Backend**: FastAPI (Python)
- **Database**: PostgreSQL + pgvector
- **Frontend**: Next.js + TypeScript + React
- **Cache**: Redis
- **AI**: OpenAI/Claude integration

## Quick Start

```bash
# Start development environment
cd infra && docker compose up -d

# Run backend
cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload

# Run frontend
cd frontend && npm install && npm run dev
```

## Features

- AI-powered project planning
- Gantt chart generation and export
- Resource estimation from historical data
- Risk assessment and alerting
- Project progress tracking

## Architecture

See docs/architecture.md for detailed architecture documentation.
