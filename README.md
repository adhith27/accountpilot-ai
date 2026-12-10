# AccountPilot AI

Secure AI-powered financial intelligence, reconciliation and practice
automation platform for Indian accounting and CA firms.

## Technology

- Frontend: React + JavaScript + Vite
- Backend: Node.js + Express.js
- ORM: Prisma
- Database: PostgreSQL
- AI service: Python + FastAPI

## Repository structure

- `frontend/` — React user interface
- `backend/` — Main API, authentication, authorisation and business logic
- `ai-service/` — Internal AI and specialist processing service
- `docs/` — Project documentation
- `infra/` — Infrastructure and deployment configuration
- `scripts/` — Development utilities

## Development rules

1. JavaScript only for frontend and Node.js backend. Do not introduce TypeScript.
2. Use feature branches; do not commit directly to `main`.
3. Submit pull requests to `develop`.
4. Never commit `.env` files, credentials, API keys or real client financial data.
5. Every protected API must enforce authentication, role permissions and firm/client access.
6. AI-generated findings must be grounded in authorised source records and reviewed by a professional.

## Current milestone

Module 1 — Multi-Client Accountant Intelligence Workspace.

See the `docs/` directory for the development plan.
