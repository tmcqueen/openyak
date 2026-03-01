# OpenYAK Database Schema

> Proposed Drizzle ORM schema for OpenYAK project management application

## Overview

This document outlines the database schema required to support OpenYAK's core features as defined in AGENTS.md.

---

## Tables

### organizations

| Column     | Type         | Constraints             | Description              |
| ---------- | ------------ | ----------------------- | ------------------------ |
| org_id     | uuid         | primary key             | Unique identifier        |
| org_name   | varchar(255) | not null                | Organization name        |
| org_logo   | varchar(500) | nullable                | URL to organization logo |
| org_banner | varchar(500) | nullable                | URL to organization banner |
| created_at | timestamp    | not null, default now() | Creation timestamp       |
| updated_at | timestamp    | not null, default now() | Last update timestamp    |

---

### organization_members

| Column     | Type        | Constraints                              | Description                        |
| ---------- | ----------- | ---------------------------------------- | ---------------------------------- |
| id         | uuid        | primary key                              | Unique identifier                  |
| org_id     | uuid        | not null, references organizations(org_id) | Organization                     |
| user_id    | uuid        | not null, references users(id)           | Member user                        |
| role       | varchar(50) | not null, default 'member'               | Role: owner, admin, member         |
| created_at | timestamp   | not null, default now()                  | Creation timestamp                 |

**Constraints:**

- Unique constraint on (org_id, user_id)
- `role` must be one of: owner, admin, member
- A user can belong to multiple organizations (many-to-many)

**Auth behavior:**

- On login, the user's session/token includes a claim for their **current organization only**
- To switch organizations, the user must **log out and log back in**, selecting a different org
- The org claim scopes all data access for that session

---

### projects

| Column      | Type         | Constraints                    | Description           |
| ----------- | ------------ | ------------------------------ | --------------------- |
| id          | uuid         | primary key                    | Unique identifier     |
| name        | varchar(255) | not null                       | Project name          |
| description | text         | nullable                       | Project description   |
| owner_id    | uuid         | not null, references users(id) | Project owner         |
| created_at  | timestamp    | not null, default now()        | Creation timestamp    |
| updated_at  | timestamp    | not null, default now()        | Last update timestamp |

---

### epics

| Column      | Type         | Constraints                       | Description                                             |
| ----------- | ------------ | --------------------------------- | ------------------------------------------------------- |
| id          | uuid         | primary key                       | Unique identifier                                       |
| project_id  | uuid         | not null, references projects(id) | Parent project                                          |
| name        | varchar(255) | not null                          | Epic name                                               |
| description | text         | nullable                          | Epic description                                        |
| is_default  | boolean      | not null, default false           | If true, this is the "Backlog" epic (cannot be deleted) |
| created_at  | timestamp    | not null, default now()           | Creation timestamp                                      |
| updated_at  | timestamp    | not null, default now()           | Last update timestamp                                   |

**Note:** A default epic called "Backlog" will be created for each project. The `is_default` flag prevents deletion.

---

### tasks

| Column      | Type         | Constraints                       | Description                                                 |
| ----------- | ------------ | --------------------------------- | ----------------------------------------------------------- |
| id          | uuid         | primary key                       | Unique identifier                                           |
| project_id  | uuid         | not null, references projects(id) | Parent project                                              |
| parent_id   | uuid         | nullable, references tasks(id)    | Parent task (for hierarchy)                                 |
| epic_id     | uuid         | nullable, references epics(id)    | Parent epic (null for project-level tasks)                  |
| title       | varchar(500) | not null                          | Task title                                                  |
| description | text         | nullable                          | Task description                                            |
| type        | varchar(50)  | not null                          | Task type: Epic, Block, Task, Chore, Bug, Feature, Decision |
| priority    | varchar(10)  | not null                          | Priority: P0, P1, P2, P3, P4                                |
| status      | varchar(50)  | not null, default 'Ready'         | Status: Ready, Blocked, In Progress, Complete, Cancelled    |
| created_at  | timestamp    | not null, default now()           | Creation timestamp                                          |
| updated_at  | timestamp    | not null, default now()           | Last update timestamp                                       |

**Constraints:**

- `type` must be one of: Epic, Block, Task, Chore, Bug, Feature, Decision
- `priority` must be one of: P0, P1, P2, P3, P4
- `status` must be one of: Ready, Blocked, In Progress, Complete, Cancelled
- If `type` = 'Epic', then `epic_id` must be NULL (Epics are direct children of Project)
- If `type` = 'Block', then `epic_id` must NOT be NULL (Blocks are children of Epics)

---

### task_blockers

| Column           | Type      | Constraints                    | Description           |
| ---------------- | --------- | ------------------------------ | --------------------- |
| id               | uuid      | primary key                    | Unique identifier     |
| blocking_task_id | uuid      | not null, references tasks(id) | Task that is blocking |
| blocked_task_id  | uuid      | not null, references tasks(id) | Task that is blocked  |
| created_at       | timestamp | not null, default now()        | Creation timestamp    |

**Constraints:**

- `blocking_task_id` != `blocked_task_id`
- Unique constraint on (blocking_task_id, blocked_task_id)

---

### task_status_updates

| Column          | Type        | Constraints                    | Description                                                       |
| --------------- | ----------- | ------------------------------ | ----------------------------------------------------------------- |
| id              | uuid        | primary key                    | Unique identifier                                                 |
| task_id         | uuid        | not null, references tasks(id) | Task being updated                                                |
| user_id         | uuid        | not null, references users(id) | User who made the update                                          |
| previous_status | varchar(50) | nullable                       | Status before update                                              |
| new_status      | varchar(50) | not null                       | Status after update                                               |
| description     | text        | nullable                       | Description of the change (e.g., "User X moved Task Y to STATUS") |
| created_at      | timestamp   | not null, default now()        | Update timestamp                                                  |

---

### task_artifacts

| Column      | Type      | Constraints                        | Description         |
| ----------- | --------- | ---------------------------------- | ------------------- |
| id          | uuid      | primary key                        | Unique identifier   |
| task_id     | uuid      | not null, references tasks(id)     | Associated task     |
| artifact_id | uuid      | not null, references artifacts(id) | Associated artifact |
| created_at  | timestamp | not null, default now()            | Creation timestamp  |

---

### artifacts

| Column            | Type         | Constraints                       | Description                                           |
| ----------------- | ------------ | --------------------------------- | ----------------------------------------------------- |
| id                | uuid         | primary key                       | Unique identifier                                     |
| project_id        | uuid         | not null, references projects(id) | Parent project                                        |
| original_filename | varchar(500) | not null                          | Original uploaded filename                            |
| stored_filename   | varchar(500) | not null                          | R2 storage filename (PROJECT_ID-RECORD_ID-VERSION_ID) |
| version_number    | integer      | not null                          | Version number (starts at 1)                          |
| version_id        | uuid         | not null                          | Unique version identifier                             |
| mime_type         | varchar(255) | not null                          | File MIME type                                        |
| file_size         | bigint       | not null                          | File size in bytes                                    |
| owner_id          | uuid         | not null, references users(id)    | Upload owner                                          |
| created_at        | timestamp    | not null, default now()           | Upload timestamp                                      |

---

### todos

| Column       | Type      | Constraints                       | Description                                  |
| ------------ | --------- | --------------------------------- | -------------------------------------------- |
| id           | uuid      | primary key                       | Unique identifier                            |
| project_id   | uuid      | nullable, references projects(id) | Optional关联 project (null for global todos) |
| owner_id     | uuid      | not null, references users(id)    | Todo owner                                   |
| description  | text      | not null                          | Todo description                             |
| done         | boolean   | not null, default false           | Completion status                            |
| is_public    | boolean   | not null, default false           | If false, only visible to owner              |
| created_at   | timestamp | not null, default now()           | Creation timestamp                           |
| completed_at | timestamp | nullable                          | Completion timestamp                         |

---

### dev_log_posts

| Column     | Type         | Constraints                       | Description             |
| ---------- | ------------ | --------------------------------- | ----------------------- |
| id         | uuid         | primary key                       | Unique identifier       |
| project_id | uuid         | not null, references projects(id) | Parent project          |
| title      | varchar(500) | not null                          | Post title              |
| content    | text         | not null                          | Post content (Markdown) |
| author_id  | uuid         | not null, references users(id)    | Post author             |
| created_at | timestamp    | not null, default now()           | Creation timestamp      |
| updated_at | timestamp    | not null, default now()           | Last update timestamp   |

---

### project_members

| Column     | Type        | Constraints                       | Description                        |
| ---------- | ----------- | --------------------------------- | ---------------------------------- |
| id         | uuid        | primary key                       | Unique identifier                  |
| project_id | uuid        | not null, references projects(id) | Project                            |
| user_id    | uuid        | not null, references users(id)    | Member user                        |
| role       | varchar(50) | not null                          | Role: owner, admin, member, viewer |
| created_at | timestamp   | not null, default now()           | Creation timestamp                 |

**Constraints:**

- Unique constraint on (project_id, user_id)
- `role` must be one of: owner, admin, member, viewer

---

### user_roles

| Column     | Type        | Constraints                    | Description        |
| ---------- | ----------- | ------------------------------ | ------------------ |
| id         | uuid        | primary key                    | Unique identifier  |
| user_id    | uuid        | not null, references users(id) | User               |
| role       | varchar(50) | not null                       | Role: SiteAdmin    |
| created_at | timestamp   | not null, default now()        | Creation timestamp |

**Constraints:**

- Unique constraint on (user_id, role)
- `role` currently supports: SiteAdmin

---

## Relationships Diagram

```
organizations
  └── organization_members (many-to-many) → users
        └── A user can belong to multiple orgs
        └── Session is scoped to ONE org (re-login to switch)

projects
  ├── epics (one-to-many)
  ├── tasks (one-to-many)
  │     ├── task_blockers (self-referencing many-to-many)
  │     ├── task_status_updates (one-to-many)
  │     └── task_artifacts (one-to-many)
  ├── artifacts (one-to-many)
  ├── todos (one-to-many)
  ├── dev_log_posts (one-to-many)
  └── project_members (one-to-many) → users
```

---

## Notes

1. **Authentication** - Users and sessions are managed by better-auth (not shown in schema)
2. **Real-time updates** - Could be implemented via Cloudflare Durable Objects or polling
3. **R2 Storage** - Artifacts stored with filename pattern: `{project_id}-{record_id}-{version_id}`
4. **Soft deletes** - Consider adding `deleted_at` timestamp to tables for soft delete functionality
