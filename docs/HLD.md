# High Level Design

## Goal
Let small teams plan and track work in shared projects, using only free tiers.

## Architecture
```mermaid
flowchart LR
  U[Browser: React SPA] -->|HTTPS| F[Frontend host and CDN]
  U -->|/api rewrite| F
  F -->|proxy| A[Express API]
  A --> D[(MongoDB Atlas)]
```

The browser only talks to one origin. The frontend host forwards `/api/*` to the API, so the session cookie stays first-party and `SameSite=Lax` works.

## Components
| Component | Responsibility |
|---|---|
| SPA | UI, quick-add parsing, filtering |
| API | Authentication, authorisation, validation, business rules |
| Database | Users, projects, tasks, activity |

## Non-functional choices
- **Security:** bcrypt (cost 12), httpOnly cookie, server-side logout, per-project authorisation, rate limit on auth, Helmet, Zod validation
- **Scalability:** the API is stateless and can run many instances; queries are indexed by project and member
- **Freshness:** the board polls every 15 seconds while visible

## Known limits
- No real-time push; it needs a long-running host, not serverless
- Reminders are in-app only; no email, so no forgotten-password reset
- Rate limit counters are per instance
- Task lists are not paginated; fine for hundreds of tasks per project
