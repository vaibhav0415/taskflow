# Low Level Design

## Layers
`routes` (HTTP and validation) → `services` (business rules) → `models` (Mongoose)

`middleware` handles authentication, project membership, roles and errors.

## Data model
```mermaid
erDiagram
  USER }o--o{ PROJECT : "member with role"
  PROJECT ||--o{ TASK : contains
  TASK ||--o{ ACTIVITY : has
  USER ||--o{ TASK : "assigned to"
  USER ||--o{ ACTIVITY : writes
```

| Collection | Key fields | Index |
|---|---|---|
| users | username, email, password, tokenVersion | email (unique) |
| projects | name, description, members[{user, role}] | members.user |
| tasks | project, title, status, priority, assignee, labels, dueDate, checklist, order, completedAt | project + status + order |
| activities | project, task, user, type, message | task + createdAt |

## API
All routes start with `/api`. Everything except signup, login and health needs the session cookie.

| Method | Path | Minimum role |
|---|---|---|
| GET | /health | public |
| POST | /auth/signup, /auth/login | public |
| GET / POST | /auth/me, /auth/logout | logged in |
| GET, POST | /projects | logged in |
| PATCH | /projects/:id | admin |
| DELETE | /projects/:id | owner |
| POST (invite), DELETE | /projects/:id/members[/:userId] | admin |
| GET, DELETE | /projects/:id/invites[/:inviteId] | admin |
| GET, POST accept, DELETE | /invites[/:inviteId] | the invited user |
| POST | /auth/verify | public |
| GET | /projects/:id/tasks, /tasks/stats | viewer |
| POST | /projects/:id/tasks | member |
| PATCH, DELETE | /projects/:id/tasks/:taskId | member |
| GET | /projects/:id/tasks/:taskId/activity | viewer |
| POST | /projects/:id/tasks/:taskId/comments | member |

Errors are `{ "message": "..." }` with status 400, 401, 403, 404, 409, 429 or 500.

## Moving a card
```mermaid
sequenceDiagram
  Browser->>API: PATCH task {status, order}
  API->>API: verify cookie, membership, role
  API->>DB: find task by id AND project
  API->>DB: save, set completedAt, log activity
  API-->>Browser: updated task
```
