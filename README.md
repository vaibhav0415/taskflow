# TaskFlow

Project and task management for small teams: Kanban board, roles, comments, activity history and a dashboard.

## Features
- Projects with `owner`, `admin`, `member` and `viewer` roles
- Drag-and-drop board: Backlog, To do, In progress, Review, Done
- Priority, assignee, labels, due date and checklist on every task
- Smart quick add: `Send report tomorrow 5pm !high #work` (parsed in the browser, no paid AI API)
- Comments and activity history per task
- Recurring tasks, due reminders and auto refresh
- Change password
- Email code verification at signup and project invites you accept or decline
- Search, filters and a dashboard with overdue and completion trends

## Stack
React 19, Vite 8, Tailwind 4 · Node 24, Express 5, Zod 4 · MongoDB, Mongoose 9 · JWT in an httpOnly cookie

## Run locally
You need Node 22.13 or newer (24 recommended) and either Docker or a MongoDB Atlas connection string.

```bash
docker compose up -d mongo      # local MongoDB
cd backend
cp .env.example .env            # set JWT_SECRET_KEY
npm install && npm run dev      # http://localhost:4001

cd ../frontend                  # in a second terminal
npm install && npm run dev      # http://localhost:5173
```

## Tests
```bash
cd backend && npm test
cd frontend && npm test && npm run lint && npm run build
```

## Docs
- [High level design](docs/HLD.md)
- [Low level design](docs/LLD.md)
- [Deployment (free tiers)](docs/DEPLOYMENT.md)
- [Docker and DevOps learning path](docs/DEVOPS.md)
