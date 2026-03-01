# Phase 1: Foundation Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Set up Cloudflare infrastructure, Drizzle database schema, and better-auth authentication foundation.

**Architecture:**

- Turborepo monorepo with separate packages for each site (main, admin, login, app)
- Database migrations using Drizzle ORM with D1
- Authentication via better-auth with Cloudflare adapter
- Shared package for types and utilities

**Tech Stack:** TypeScript, Turborepo, Cloudflare Workers, Drizzle ORM, better-auth, Bun

**Prerequisites:**

- Schema document: `docs/plans/database-schema.md`
- Cloudflare account with D1 and R2 configured

---

## Task 1: Initialize Monorepo Structure

**Files:**

- Modify: `package.json` (root)
- Create: `turbo.json`
- Create: `tsconfig.json` (root)
- Create: `packages/shared/package.json`
- Create: `packages/shared/tsconfig.json`
- Create: `apps/main/package.json`
- Create: `apps/admin/package.json`
- Create: `apps/login/package.json`
- Create: `apps/app/package.json`

**Step 1: Create root package.json with Turborepo**

```json
{
  "name": "openyak",
  "private": true,
  "scripts": {
    "build": "turbo build",
    "dev": "turbo dev",
    "lint": "turbo lint",
    "test": "turbo test"
  },
  "devDependencies": {
    "turbo": "^2.0.0",
    "typescript": "^5.0.0"
  },
  "packageManager": "bun@1.0.0"
}
```

**Step 2: Create turbo.json**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {},
    "test": {}
  }
}
```

**Step 3: Create shared package**

```json
{
  "name": "@openyak/shared",
  "version": "0.0.0",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  }
}
```

**Step 4: Create apps with their package.json files**

Each app needs:

- `apps/main/` - Astro static site
- `apps/admin/` - Astro site with auth
- `apps/login/` - Vite + React + Mantine SPA
- `apps/app/` - TanStack Start + React dynamic app

**Step 5: Commit**

```bash
git add -A
git commit -m "chore: initialize monorepo structure with Turborepo"
```

---

## Task 2: Set Up Cloudflare Infrastructure

**Files:**

- Create: `wrangler.toml` (root)
- Create: `.dev.vars` (for local development)
- Create: `drizzle.config.ts`

**Step 1: Create wrangler.toml**

```toml
name = "openyak"
compatibility_date = "2024-01-01"

[[d1_databases]]
binding = "DB"
database_name = "openyak-db"
database_id = "your-database-id"

[[r2_buckets]]
binding = "ARTIFACTS"
bucket_name = "openyak-artifacts"
```

**Step 2: Create Drizzle config**

```typescript
import type { Config } from "drizzle-kit";

export default {
  schema: "./packages/shared/src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: ".dev.vars", // or use wrangler for remote
  },
} satisfies Config;
```

**Step 3: Create local dev vars**

```bash
# .dev.vars
AUTH_SECRET=your-secret-key-min-32-chars-long!!
DATABASE_URL=local.db
```

**Step 4: Commit**

```bash
git add -A
git commit -m "chore: add Cloudflare infrastructure config"
```

---

## Task 3: Create Drizzle Database Schema

**Files:**

- Create: `packages/shared/src/db/schema.ts`
- Create: `packages/shared/src/db/index.ts`
- Create: `packages/shared/src/types/index.ts`

**Step 1: Create schema.ts**

```typescript
import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import {
  uuid,
  varchar,
  text as textType,
  timestamp,
  boolean,
  integer as int,
} from "drizzle-orm/core";

// Organizations
export const organizations = sqliteTable("organizations", {
  orgId: uuid("org_id").primaryKey(),
  orgName: varchar("org_name", { length: 255 }).notNull(),
  orgLogo: varchar("org_logo", { length: 500 }),
  orgBanner: varchar("org_banner", { length: 500 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Organization Members (many-to-many: users <-> organizations)
// A user can belong to multiple orgs, but their session is scoped to ONE org.
// To switch orgs, the user must log out and log back in.
export const organizationMembers = sqliteTable("organization_members", {
  id: uuid("id").primaryKey(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.orgId),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  role: varchar("role", { length: 50 }).notNull().default("member"), // owner, admin, member
  createdAt: timestamp("created_at").defaultNow(),
});

// Users table (managed by better-auth, but we extend it)
export const users = sqliteTable("users", {
  id: uuid("id").primaryKey(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 255 }).notNull().unique(),
  emailVerified: boolean("email_verified").default(false),
  image: varchar("image", { length: 500 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Sessions table (better-auth)
export const sessions = sqliteTable("sessions", {
  id: uuid("id").primaryKey(),
  expiresAt: timestamp("expires_at"),
  token: varchar("token", { length: 255 }).notNull().unique(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  userId: uuid("user_id").references(() => users.id),
});

// Accounts table (better-auth)
export const accounts = sqliteTable("accounts", {
  id: uuid("id").primaryKey(),
  accountId: varchar("account_id", { length: 255 }).notNull(),
  providerId: varchar("provider_id", { length: 255 }).notNull(),
  userId: uuid("user_id").references(() => users.id),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Projects
export const projects = sqliteTable("projects", {
  id: uuid("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: textType("description"),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Project Members
export const projectMembers = sqliteTable("project_members", {
  id: uuid("id").primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  role: varchar("role", { length: 50 }).notNull().default("member"), // owner, admin, member, viewer
  createdAt: timestamp("created_at").defaultNow(),
});

// Epics
export const epics = sqliteTable("epics", {
  id: uuid("id").primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: textType("description"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Tasks
export const tasks = sqliteTable("tasks", {
  id: uuid("id").primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id),
  parentId: uuid("parent_id"),
  epicId: uuid("epic_id").references(() => epics.id),
  title: varchar("title", { length: 500 }).notNull(),
  description: textType("description"),
  type: varchar("type", { length: 50 }).notNull(), // Epic, Block, Task, Chore, Bug, Feature, Decision
  priority: varchar("priority", { length: 10 }).notNull().default("P2"), // P0-P4
  status: varchar("status", { length: 50 }).notNull().default("Ready"), // Ready, Blocked, In Progress, Complete, Cancelled
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Task Blockers
export const taskBlockers = sqliteTable("task_blockers", {
  id: uuid("id").primaryKey(),
  blockingTaskId: uuid("blocking_task_id")
    .notNull()
    .references(() => tasks.id),
  blockedTaskId: uuid("blocked_task_id")
    .notNull()
    .references(() => tasks.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Task Status Updates
export const taskStatusUpdates = sqliteTable("task_status_updates", {
  id: uuid("id").primaryKey(),
  taskId: uuid("task_id")
    .notNull()
    .references(() => tasks.id),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  previousStatus: varchar("previous_status", { length: 50 }),
  newStatus: varchar("new_status", { length: 50 }).notNull(),
  description: textType("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Artifacts
export const artifacts = sqliteTable("artifacts", {
  id: uuid("id").primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id),
  originalFilename: varchar("original_filename", { length: 500 }).notNull(),
  storedFilename: varchar("stored_filename", { length: 500 }).notNull(),
  versionNumber: int("version_number").notNull().default(1),
  versionId: uuid("version_id").notNull(),
  mimeType: varchar("mime_type", { length: 255 }).notNull(),
  fileSize: real("file_size").notNull(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Task Artifacts
export const taskArtifacts = sqliteTable("task_artifacts", {
  id: uuid("id").primaryKey(),
  taskId: uuid("task_id")
    .notNull()
    .references(() => tasks.id),
  artifactId: uuid("artifact_id")
    .notNull()
    .references(() => artifacts.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Todos
export const todos = sqliteTable("todos", {
  id: uuid("id").primaryKey(),
  projectId: uuid("project_id").references(() => projects.id),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id),
  description: textType("description").notNull(),
  done: boolean("done").notNull().default(false),
  isPublic: boolean("is_public").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

// Dev Log Posts
export const devLogPosts = sqliteTable("dev_log_posts", {
  id: uuid("id").primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id),
  title: varchar("title", { length: 500 }).notNull(),
  content: textType("content").notNull(),
  authorId: uuid("author_id")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User Roles
export const userRoles = sqliteTable("user_roles", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  role: varchar("role", { length: 50 }).notNull(), // SiteAdmin
  createdAt: timestamp("created_at").defaultNow(),
});

// Type exports
export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
export type OrganizationMember = typeof organizationMembers.$inferSelect;
export type NewOrganizationMember = typeof organizationMembers.$inferInsert;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;
export type Epic = typeof epics.$inferSelect;
export type NewEpic = typeof epics.$inferInsert;
export type Todo = typeof todos.$inferSelect;
export type NewTodo = typeof todos.$inferInsert;
export type Artifact = typeof artifacts.$inferSelect;
export type NewArtifact = typeof artifacts.$inferInsert;
export type DevLogPost = typeof devLogPosts.$inferSelect;
export type NewDevLogPost = typeof devLogPosts.$inferInsert;
```

**Step 2: Create db index.ts**

```typescript
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export { schema };
export type Database = ReturnType<typeof drizzle>;
```

**Step 3: Create types index.ts**

```typescript
// Task type enum
export const TASK_TYPES = [
  "Epic",
  "Block",
  "Task",
  "Chore",
  "Bug",
  "Feature",
  "Decision",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

// Priority enum
export const PRIORITIES = ["P0", "P1", "P2", "P3", "P4"] as const;
export type Priority = (typeof PRIORITIES)[number];

// Status enum
export const STATUSES = [
  "Ready",
  "Blocked",
  "In Progress",
  "Complete",
  "Cancelled",
] as const;
export type Status = (typeof STATUSES)[number];

// Organization roles
export const ORG_ROLES = ["owner", "admin", "member"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

// Project roles
export const PROJECT_ROLES = ["owner", "admin", "member", "viewer"] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];
```

**Step 4: Commit**

```bash
git add -A
git commit -m "feat: add Drizzle database schema"
```

---

## Task 4: Set Up better-auth

**Files:**

- Create: `packages/auth/src/index.ts`
- Create: `packages/auth/package.json`

**Step 1: Create auth package**

```json
{
  "name": "@openyak/auth",
  "version": "0.0.0",
  "main": "./src/index.ts",
  "dependencies": {
    "better-auth": "1.4.19",
    "drizzle-orm": "0.45.1"
  }
}
```

**Step 2: Create auth configuration**

```typescript
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@openyak/shared/db";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: {
      user: "users",
      session: "sessions",
      account: "accounts",
    },
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
    // Session is scoped to a single organization.
    // The current org claim is set at login time.
    // User must log out and back in to switch orgs.
    additionalFields: {
      orgId: { type: "string", required: true },
    },
  },
  advanced: {
    generateId: () => crypto.randomUUID(),
  },
});

export type Session = typeof auth.$Infer.Session.session;
export type User = typeof auth.$Infer.Session.user;
```

**Step 3: Commit**

```bash
git add -A
git commit -m "feat: set up better-auth with Drizzle adapter"
```

---

## Task 5: Create API Client Utilities

**Files:**

- Create: `packages/shared/src/api/client.ts`
- Create: `packages/shared/src/api/types.ts`

**Step 1: Create API client**

```typescript
const API_BASE =
  typeof window !== "undefined"
    ? "/api"
    : process.env.API_URL || "http://localhost:8787/api";

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const url = `${API_BASE}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    return { error: data.message || "Request failed" };
  }

  return { data };
}

export const api = {
  get: <T>(endpoint: string) => request<T>(endpoint),
  post: <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, { method: "POST", body: JSON.stringify(body) }),
  put: <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, { method: "PUT", body: JSON.stringify(body) }),
  delete: <T>(endpoint: string) => request<T>(endpoint, { method: "DELETE" }),
};
```

**Step 2: Create API types**

```typescript
import type {
  Project,
  Task,
  Epic,
  Todo,
  Artifact,
  DevLogPost,
} from "../db/schema";

export interface CreateProjectInput {
  name: string;
  description?: string;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
}

export interface CreateTaskInput {
  projectId: string;
  title: string;
  description?: string;
  type: "Epic" | "Block" | "Task" | "Chore" | "Bug" | "Feature" | "Decision";
  priority?: "P0" | "P1" | "P2" | "P3" | "P4";
  status?: "Ready" | "Blocked" | "In Progress" | "Complete" | "Cancelled";
  parentId?: string;
  epicId?: string;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  priority?: "P0" | "P1" | "P2" | "P3" | "P4";
  status?: "Ready" | "Blocked" | "In Progress" | "Complete" | "Cancelled";
  parentId?: string;
  epicId?: string;
}

export interface CreateTodoInput {
  projectId?: string;
  description: string;
  isPublic?: boolean;
}

export interface UpdateTodoInput {
  description?: string;
  done?: boolean;
  isPublic?: boolean;
}
```

**Step 3: Commit**

```bash
git add -A
git commit -m "feat: add API client utilities"
```

---

## Task 6: Write Tests for Schema

**Files:**

- Create: `packages/shared/src/db/__tests__/schema.test.ts`

**Step 1: Write failing test**

```typescript
import { describe, it, expect } from "bun:test";
import { TASK_TYPES, PRIORITIES, STATUSES } from "../types";

describe("Database types", () => {
  it("should have valid task types", () => {
    expect(TASK_TYPES).toContain("Epic");
    expect(TASK_TYPES).toContain("Block");
    expect(TASK_TYPES).toContain("Task");
    expect(TASK_TYPES).toContain("Chore");
    expect(TASK_TYPES).toContain("Bug");
    expect(TASK_TYPES).toContain("Feature");
    expect(TASK_TYPES).toContain("Decision");
  });

  it("should have valid priorities", () => {
    expect(PRIORITIES).toContain("P0");
    expect(PRIORITIES).toContain("P1");
    expect(PRIORITIES).toContain("P2");
    expect(PRIORITIES).toContain("P3");
    expect(PRIORITIES).toContain("P4");
  });

  it("should have valid statuses", () => {
    expect(STATUSES).toContain("Ready");
    expect(STATUSES).toContain("Blocked");
    expect(STATUSES).toContain("In Progress");
    expect(STATUSES).toContain("Complete");
    expect(STATUSES).toContain("Cancelled");
  });
});
```

**Step 2: Run test**

```bash
cd packages/shared && bun test
```

Expected: PASS (type constants are correct)

**Step 3: Commit**

```bash
git add -A
git commit -m "test: add schema type tests"
```

---

## Task 7: Verify Build

**Step 1: Run turbo build**

```bash
bun run build
```

Expected: All packages build successfully

**Step 2: Commit**

```bash
git add -A
git commit -m "chore: verify monorepo builds"
```

---

## Summary

| Task | Description               | Files Changed                                                |
| ---- | ------------------------- | ------------------------------------------------------------ |
| 1    | Initialize Monorepo       | package.json, turbo.json, tsconfig.json, app/\*/package.json |
| 2    | Cloudflare Infrastructure | wrangler.toml, drizzle.config.ts, .dev.vars                  |
| 3    | Drizzle Schema            | packages/shared/src/db/schema.ts, types/index.ts (includes organizations + org_members) |
| 4    | better-auth Setup         | packages/auth/src/index.ts                                   |
| 5    | API Client                | packages/shared/src/api/client.ts, types.ts                  |
| 6    | Schema Tests              | packages/shared/src/db/**tests**/schema.test.ts              |
| 7    | Verify Build              | -                                                            |

## Next Steps

After Phase 1 is complete:

- Proceed to Phase 2: Auth & Login (Login page SPA)
- Phase 1 creates the foundation all subsequent phases depend on
