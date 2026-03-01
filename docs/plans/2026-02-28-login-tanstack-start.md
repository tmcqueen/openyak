# Login App: TanStack Start Migration

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Migrate the login app from a Vite SPA to TanStack Start with file-based routing, SSR, and server functions. Add routes for login, onboarding, password recovery, change password, and user profile.

**Architecture:**

- TanStack Start (Vite plugin + TanStack Router + server functions) deployed to Cloudflare Workers
- Mantine v8 for all UI (NO Tailwind, NO shadcn — ever)
- better-auth handles authentication, called via server functions
- Cloudflare D1 via Drizzle ORM for persistence

**Tech Stack:** TypeScript, TanStack Start, TanStack Router, React 19, Mantine v8, better-auth, Drizzle ORM, Cloudflare Workers/D1, Vite 7

**Design doc:** `docs/plans/2026-02-28-login-tanstack-start-design.md`

**Prerequisites:**

- Phase 1 foundation (orgs + org_members tables) does NOT need to be complete — org picker will be stubbed until those tables exist
- Working Cloudflare D1 database with auth tables already migrated

---

## Task 1: Install TanStack Start Dependencies

**Files:**

- Modify: `apps/login/package.json`

**Step 1: Install TanStack Start and Router**

```bash
cd apps/login && pnpm add @tanstack/react-router @tanstack/react-start
```

**Step 2: Verify dependencies installed**

```bash
cd apps/login && pnpm ls @tanstack/react-router @tanstack/react-start
```

Expected: Both packages listed with versions.

**Step 3: Create .env.example**

Create environment variable template for the login app:

```bash
cat > apps/login/.env.example << 'EOF'
# Auth service base URL
VITE_AUTH_BASE_URL=http://localhost:6060

# Projects site URL for post-login redirect
VITE_PROJECTS_SITE_URL=http://localhost:3000
EOF
```

**Step 4: Commit**

```bash
git add apps/login/package.json apps/login/.env.example pnpm-lock.yaml
git commit -m "chore(login): add TanStack Start and Router dependencies, add env config template"
```

---

## Task 2: Restructure to TanStack Start Project Layout

**Files:**

- Modify: `apps/login/vite.config.ts`
- Modify: `apps/login/wrangler.json`
- Modify: `apps/login/tsconfig.json`
- Create: `apps/login/src/router.tsx`
- Create: `apps/login/src/app.tsx`
- Create: `apps/login/src/routes/__root.tsx`
- Create: `apps/login/src/routes/login.tsx`
- Delete: `apps/login/index.html`
- Delete: `apps/login/src/react-app/main.tsx`
- Delete: `apps/login/src/react-app/App.tsx`
- Delete: `apps/login/src/worker/index.ts`
- Delete: `apps/login/tsconfig.app.json`
- Delete: `apps/login/tsconfig.node.json`
- Delete: `apps/login/tsconfig.worker.json`

**Step 1: Update vite.config.ts**

Replace the entire file. TanStack Start uses its own Vite plugin which handles SSR and routing. The `cloudflare` plugin targets the `ssr` environment specifically. Order matters — cloudflare must come before tanstackStart.

```typescript
// apps/login/vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tanstackStart(),
    react(),
  ],
  server: {
    port: 6060,
  },
});
```

**Step 2: Update wrangler.json**

TanStack Start manages the server entry point. Remove the `main` and `assets` fields — the cloudflare vite plugin handles these. Keep D1 bindings.

```json
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "openyak_login",
  "compatibility_date": "2025-10-08",
  "compatibility_flags": ["nodejs_compat"],
  "main": "@tanstack/react-start/server-entry",
  "observability": {
    "enabled": true
  },
  "upload_source_maps": true,
  "d1_databases": [
    {
      "binding": "openyak_authdb",
      "database_name": "openyak_authdb",
      "database_id": "5c1850f6-1edf-451f-8596-9423af63bd46"
    },
    {
      "binding": "openyak_datadb",
      "database_name": "openyak_datadb",
      "database_id": "afdcc015-0753-4b65-ad36-21387039b622"
    }
  ]
}
```

**Step 3: Replace tsconfig.json**

TanStack Start needs a single tsconfig, not the split app/node/worker setup. Remove the three sub-configs and replace the root one.

Delete these files:
- `apps/login/tsconfig.app.json`
- `apps/login/tsconfig.node.json`
- `apps/login/tsconfig.worker.json`

Replace `apps/login/tsconfig.json` with:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "paths": {
      "~/*": ["./src/*"]
    }
  },
  "include": ["src"]
}
```

**Step 4: Create app.tsx (TanStack Start entry)**

This is the server-side entry that TanStack Start uses to render the HTML document. It replaces `index.html`.

```tsx
// apps/login/src/app.tsx
import {
  createStartHandler,
  defaultStreamHandler,
} from "@tanstack/react-start/server";
import { getRouter } from "./router";

export default createStartHandler({
  getRouter,
})(defaultStreamHandler);
```

**Step 5: Create router.tsx**

The router configuration. Imports the auto-generated route tree.

```tsx
// apps/login/src/router.tsx
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
  });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
```

**Step 6: Create __root.tsx (root layout)**

This replaces both `index.html` and `main.tsx`. It wraps everything in MantineProvider and renders the HTML shell.

```tsx
// apps/login/src/routes/__root.tsx
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import { MantineProvider } from "@mantine/core";
import "@mantine/core/styles.css";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <MantineProvider defaultColorScheme="light">
          <Outlet />
        </MantineProvider>
        <Scripts />
      </body>
    </html>
  );
}
```

**Step 7: Create login.tsx route (migrate existing login form)**

Move the existing login form from `src/react-app/App.tsx` into the TanStack Router file-based route format.

```tsx
// apps/login/src/routes/login.tsx
import { createFileRoute } from "@tanstack/react-router";
import {
  Button,
  PasswordInput,
  Stack,
  TextInput,
  Title,
  Text,
  Paper,
  Anchor,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { createAuthClient } from "better-auth/react";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

interface LoginFormValues {
  email: string;
  password: string;
}

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const { redirect } = Route.useSearch<{ redirect?: string }>();

  const form = useForm<LoginFormValues>({
    mode: "uncontrolled",
    initialValues: {
      email: "",
      password: "",
    },
    validate: {
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : "Invalid email address",
      password: (value) => (value.length < 1 ? "Password is required" : null),
    },
  });

  const handleSubmit = async (values: LoginFormValues) => {
    try {
      await authClient.signIn.email({
        email: values.email,
        password: values.password,
        callbackURL: redirect ?? undefined,
      });
    } catch {
      form.setFieldError("password", "Invalid email or password");
    }
  };

  return (
    <Stack align="center" justify="center" h="100vh" bg="gray.0">
      <Paper shadow="md" p="xl" radius="md" w={360}>
        <Title order={2} ta="center" mb="md">
          Welcome Back
        </Title>
        <Text c="dimmed" size="sm" ta="center" mb="lg">
          Sign in to your account
        </Text>
        <form onSubmit={form.onSubmit(handleSubmit)}>
          <Stack>
            <TextInput
              label="Email"
              placeholder="your@email.com"
              required
              key={form.key("email")}
              {...form.getInputProps("email")}
            />
            <PasswordInput
              label="Password"
              placeholder="Your password"
              required
              key={form.key("password")}
              {...form.getInputProps("password")}
            />
            <Button type="submit" fullWidth mt="md">
              Sign In
            </Button>
            <Anchor
              component="a"
              href="/forgot-password"
              size="sm"
              ta="center"
            >
              Forgot your password?
            </Anchor>
          </Stack>
        </form>
      </Paper>
    </Stack>
  );
}
```

**Step 8: Delete old files**

Delete these files that are no longer needed:
- `apps/login/index.html`
- `apps/login/src/react-app/main.tsx`
- `apps/login/src/react-app/App.tsx`
- `apps/login/src/react-app/vite-env.d.ts`
- `apps/login/src/react-app/index.css`
- `apps/login/src/react-app/assets/` (entire directory)
- `apps/login/src/worker/index.ts`

**Step 9: Update package.json scripts**

Update the `scripts` section in `apps/login/package.json`:

```json
{
  "scripts": {
    "dev": "vite dev",
    "build": "vite build && tsc --noEmit",
    "preview": "vite preview",
    "deploy": "pnpm run build && wrangler deploy",
    "cf-typegen": "wrangler types",
    "lint": "eslint ."
  }
}
```

**Step 10: Run dev server to verify**

```bash
cd apps/login && pnpm dev
```

Expected: Dev server starts on port 6060. Navigate to `http://localhost:6060/login` and see the login form rendered with Mantine styling.

**Step 11: Commit**

```bash
git add -A
git commit -m "feat(login): migrate to TanStack Start with file-based routing"
```

---

## Task 3: Add Server Auth Functions

**Files:**

- Modify: `apps/login/src/lib/auth.ts`
- Create: `apps/login/src/server/auth.ts`
- Keep: `apps/login/src/lib/database.ts` (no changes)
- Keep: `apps/login/src/lib/auth-schema.ts` (no changes)

**Step 1: Create server auth functions**

These are TanStack Start server functions that call better-auth. They run on the server and are callable from route loaders and client components.

```typescript
// apps/login/src/server/auth.ts
import { createServerFn } from "@tanstack/react-start";
import { auth } from "../lib/auth";

export const getCurrentUser = createServerFn({ method: "GET" }).handler(
  async ({ request }) => {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      return null;
    }

    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      image: session.user.image,
    };
  },
);
```

**Step 2: Wire up better-auth API handler**

TanStack Start needs to forward `/api/auth/*` requests to better-auth. Update the auth config to expose the handler, and create an API route.

Create an API route file:

```typescript
// apps/login/src/routes/api/auth/$.tsx
import { createAPIFileRoute } from "@tanstack/react-start/api";
import { auth } from "../../../lib/auth";

export const APIRoute = createAPIFileRoute("/api/auth/$")({
  GET: ({ request }) => auth.handler(request),
  POST: ({ request }) => auth.handler(request),
});
```

**Step 3: Run dev server and verify auth endpoint**

```bash
cd apps/login && pnpm dev
```

Then test the auth endpoint:

```bash
curl -s http://localhost:6060/api/auth/ok
```

Expected: JSON response from better-auth (e.g., `{"ok":true}` or similar health check).

**Step 4: Commit**

```bash
git add apps/login/src/server/ apps/login/src/routes/api/
git commit -m "feat(login): add server auth functions and API route"
```

---

## Task 4: Add AuthCard Shared Component

**Files:**

- Create: `apps/login/src/components/AuthCard.tsx`

**Step 1: Create the shared card layout**

All auth pages use this centered card pattern. Extract it so routes stay clean.

```tsx
// apps/login/src/components/AuthCard.tsx
import { Paper, Stack, Title, Text } from "@mantine/core";
import type { ReactNode } from "react";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  width?: number;
}

export function AuthCard({
  title,
  subtitle,
  children,
  width = 360,
}: AuthCardProps) {
  return (
    <Stack align="center" justify="center" h="100vh" bg="gray.0">
      <Paper shadow="md" p="xl" radius="md" w={width}>
        <Title order={2} ta="center" mb="md">
          {title}
        </Title>
        {subtitle && (
          <Text c="dimmed" size="sm" ta="center" mb="lg">
            {subtitle}
          </Text>
        )}
        {children}
      </Paper>
    </Stack>
  );
}
```

**Step 2: Refactor login.tsx to use AuthCard**

Update `apps/login/src/routes/login.tsx` — replace the inline `Stack > Paper > Title > Text` wrapper with `AuthCard`:

Search params accepted by `/login`:
- `orgId` — if present, skip org picker and log directly into this org
- `returnUrl` — if present, redirect here after successful login
- If neither is set and user belongs to one org, redirect to the projects site org page

```tsx
// apps/login/src/routes/login.tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Button,
  PasswordInput,
  Stack,
  TextInput,
  Anchor,
  UnstyledButton,
  Group,
  Avatar,
  Text,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

// Projects site base URL from env, falls back to localhost in dev
const PROJECTS_SITE_URL = import.meta.env.VITE_PROJECTS_SITE_URL || "http://localhost:3000";

interface LoginSearchParams {
  orgId?: string;
  returnUrl?: string;
}

interface LoginFormValues {
  email: string;
  password: string;
}

interface UserOrg {
  orgId: string;
  orgName: string;
  orgLogo: string | null;
}

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const { orgId, returnUrl } = Route.useSearch<LoginSearchParams>();
  const [orgs, setOrgs] = useState<UserOrg[] | null>(null);

  const form = useForm<LoginFormValues>({
    mode: "uncontrolled",
    initialValues: {
      email: "",
      password: "",
    },
    validate: {
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : "Invalid email address",
      password: (value) => (value.length < 1 ? "Password is required" : null),
    },
  });

  // Redirect to the appropriate destination after org is selected/determined
  function redirectAfterLogin(selectedOrgId: string) {
    if (returnUrl) {
      window.location.href = returnUrl;
    } else {
      // Default: go to the org page on the projects site
      window.location.href = `${PROJECTS_SITE_URL}/org/${selectedOrgId}`;
    }
  }

  const handleSubmit = async (values: LoginFormValues) => {
    try {
      await authClient.signIn.email({
        email: values.email,
        password: values.password,
      });

      // TODO: Fetch user's orgs via server function
      // const userOrgs = await getUserOrgs();
      const userOrgs: UserOrg[] = []; // Stub until org tables exist

      if (orgId) {
        // orgId in search params — skip picker, use directly
        // TODO: Set orgId claim in session via server function
        redirectAfterLogin(orgId);
      } else if (userOrgs.length === 1) {
        // Single org — auto-select
        // TODO: Set orgId claim in session via server function
        redirectAfterLogin(userOrgs[0].orgId);
      } else if (userOrgs.length > 1) {
        // Multiple orgs — show picker
        setOrgs(userOrgs);
      } else {
        // No orgs — redirect to projects site root
        if (returnUrl) {
          window.location.href = returnUrl;
        } else {
          window.location.href = PROJECTS_SITE_URL;
        }
      }
    } catch {
      form.setFieldError("password", "Invalid email or password");
    }
  };

  const handleOrgSelect = async (selectedOrgId: string) => {
    // TODO: Set orgId claim in session via server function
    redirectAfterLogin(selectedOrgId);
  };

  // Show org picker after successful auth if multiple orgs
  if (orgs) {
    return (
      <AuthCard title="Select Organization" subtitle="Choose which org to sign into">
        <Stack>
          {orgs.map((org) => (
            <UnstyledButton
              key={org.orgId}
              onClick={() => handleOrgSelect(org.orgId)}
              p="sm"
              style={{ borderRadius: 8, border: "1px solid var(--mantine-color-gray-3)" }}
            >
              <Group>
                <Avatar src={org.orgLogo} radius="sm" />
                <Text fw={500}>{org.orgName}</Text>
              </Group>
            </UnstyledButton>
          ))}
        </Stack>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Welcome Back" subtitle="Sign in to your account">
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <TextInput
            label="Email"
            placeholder="your@email.com"
            required
            key={form.key("email")}
            {...form.getInputProps("email")}
          />
          <PasswordInput
            label="Password"
            placeholder="Your password"
            required
            key={form.key("password")}
            {...form.getInputProps("password")}
          />
          <Button type="submit" fullWidth mt="md">
            Sign In
          </Button>
          <Anchor component="a" href="/forgot-password" size="sm" ta="center">
            Forgot your password?
          </Anchor>
        </Stack>
      </form>
    </AuthCard>
  );
}
```

**Step 3: Verify login page still renders correctly**

```bash
cd apps/login && pnpm dev
```

Navigate to `http://localhost:6060/login`. Verify identical appearance to before.

**Step 4: Commit**

```bash
git add apps/login/src/components/ apps/login/src/routes/login.tsx
git commit -m "refactor(login): extract AuthCard shared component"
```

---

## Task 5: Add Forgot Password Route

**Files:**

- Create: `apps/login/src/routes/forgot-password.tsx`

**Step 1: Create the forgot password page**

```tsx
// apps/login/src/routes/forgot-password.tsx
import { createFileRoute } from "@tanstack/react-router";
import { Button, Stack, TextInput, Anchor, Alert } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);

  const form = useForm({
    mode: "uncontrolled",
    initialValues: { email: "" },
    validate: {
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : "Invalid email address",
    },
  });

  const handleSubmit = async (values: { email: string }) => {
    await authClient.forgetPassword({
      email: values.email,
      redirectTo: "/reset-password",
    });
    setSent(true);
  };

  return (
    <AuthCard title="Forgot Password" subtitle="We'll send you a reset link">
      {sent ? (
        <Stack>
          <Alert color="green">
            If an account exists with that email, you'll receive a password
            reset link shortly.
          </Alert>
          <Anchor component="a" href="/login" size="sm" ta="center">
            Back to login
          </Anchor>
        </Stack>
      ) : (
        <form onSubmit={form.onSubmit(handleSubmit)}>
          <Stack>
            <TextInput
              label="Email"
              placeholder="your@email.com"
              required
              key={form.key("email")}
              {...form.getInputProps("email")}
            />
            <Button type="submit" fullWidth mt="md">
              Send Reset Link
            </Button>
            <Anchor component="a" href="/login" size="sm" ta="center">
              Back to login
            </Anchor>
          </Stack>
        </form>
      )}
    </AuthCard>
  );
}
```

**Step 2: Verify the page renders**

```bash
cd apps/login && pnpm dev
```

Navigate to `http://localhost:6060/forgot-password`. Verify the form renders with email input and submit button.

**Step 3: Commit**

```bash
git add apps/login/src/routes/forgot-password.tsx
git commit -m "feat(login): add forgot password page"
```

---

## Task 6: Add Reset Password Route

**Files:**

- Create: `apps/login/src/routes/reset-password.tsx`

**Step 1: Create the reset password page**

This page is linked from the email. The reset token arrives as a search param.

```tsx
// apps/login/src/routes/reset-password.tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Button,
  Stack,
  PasswordInput,
  Alert,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token } = Route.useSearch<{ token?: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const form = useForm({
    mode: "uncontrolled",
    initialValues: {
      password: "",
      confirmPassword: "",
    },
    validate: {
      password: (value) =>
        value.length < 8 ? "Password must be at least 8 characters" : null,
      confirmPassword: (value, values) =>
        value !== values.password ? "Passwords do not match" : null,
    },
  });

  if (!token) {
    return (
      <AuthCard title="Invalid Link">
        <Alert color="red">
          This password reset link is invalid or has expired. Please request a
          new one.
        </Alert>
      </AuthCard>
    );
  }

  const handleSubmit = async (values: {
    password: string;
    confirmPassword: string;
  }) => {
    try {
      await authClient.resetPassword({
        newPassword: values.password,
        token,
      });
      navigate({ to: "/login" });
    } catch {
      setError("Failed to reset password. The link may have expired.");
    }
  };

  return (
    <AuthCard title="Set New Password" subtitle="Enter your new password">
      {error && (
        <Alert color="red" mb="md">
          {error}
        </Alert>
      )}
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <PasswordInput
            label="New Password"
            placeholder="At least 8 characters"
            required
            key={form.key("password")}
            {...form.getInputProps("password")}
          />
          <PasswordInput
            label="Confirm Password"
            placeholder="Repeat your password"
            required
            key={form.key("confirmPassword")}
            {...form.getInputProps("confirmPassword")}
          />
          <Button type="submit" fullWidth mt="md">
            Reset Password
          </Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
```

**Step 2: Verify the page renders**

```bash
cd apps/login && pnpm dev
```

Navigate to `http://localhost:6060/reset-password?token=test123`. Verify the form renders with password fields. Navigate to `http://localhost:6060/reset-password` (no token) and verify the "Invalid Link" message shows.

**Step 3: Commit**

```bash
git add apps/login/src/routes/reset-password.tsx
git commit -m "feat(login): add reset password page"
```

---

## Task 7: Add Auth Guard Layout Route

**Files:**

- Create: `apps/login/src/routes/_authed.tsx`

**Step 1: Create the auth guard layout**

This is a pathless layout route. The underscore prefix means it doesn't add a URL segment. All routes under `_authed/` will pass through this `beforeLoad` check.

```tsx
// apps/login/src/routes/_authed.tsx
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getCurrentUser } from "../server/auth";

export const Route = createFileRoute("/_authed")({
  beforeLoad: async ({ location }) => {
    const user = await getCurrentUser();

    if (!user) {
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
      });
    }

    return { user };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  return <Outlet />;
}
```

**Step 2: Verify unauthenticated access redirects**

```bash
cd apps/login && pnpm dev
```

Navigate to `http://localhost:6060/change-password` (will exist after Task 8). For now, just verify the file has no TypeScript errors:

```bash
cd apps/login && pnpm tsc --noEmit
```

Expected: No type errors.

**Step 3: Commit**

```bash
git add apps/login/src/routes/_authed.tsx
git commit -m "feat(login): add auth guard layout route"
```

---

## Task 8: Add Change Password Route

**Files:**

- Create: `apps/login/src/routes/_authed/change-password.tsx`

**Step 1: Create the change password page**

```tsx
// apps/login/src/routes/_authed/change-password.tsx
import { createFileRoute } from "@tanstack/react-router";
import {
  Button,
  Stack,
  PasswordInput,
  Alert,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

export const Route = createFileRoute("/_authed/change-password")({
  component: ChangePasswordPage,
});

function ChangePasswordPage() {
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm({
    mode: "uncontrolled",
    initialValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
    validate: {
      currentPassword: (value) =>
        value.length < 1 ? "Current password is required" : null,
      newPassword: (value) =>
        value.length < 8 ? "Password must be at least 8 characters" : null,
      confirmPassword: (value, values) =>
        value !== values.newPassword ? "Passwords do not match" : null,
    },
  });

  const handleSubmit = async (values: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    setError(null);
    setSuccess(false);

    try {
      await authClient.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      setSuccess(true);
      form.reset();
    } catch {
      setError("Failed to change password. Check your current password.");
    }
  };

  return (
    <AuthCard title="Change Password" subtitle="Update your account password">
      {success && (
        <Alert color="green" mb="md">
          Password changed successfully.
        </Alert>
      )}
      {error && (
        <Alert color="red" mb="md">
          {error}
        </Alert>
      )}
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <PasswordInput
            label="Current Password"
            placeholder="Your current password"
            required
            key={form.key("currentPassword")}
            {...form.getInputProps("currentPassword")}
          />
          <PasswordInput
            label="New Password"
            placeholder="At least 8 characters"
            required
            key={form.key("newPassword")}
            {...form.getInputProps("newPassword")}
          />
          <PasswordInput
            label="Confirm New Password"
            placeholder="Repeat your new password"
            required
            key={form.key("confirmPassword")}
            {...form.getInputProps("confirmPassword")}
          />
          <Button type="submit" fullWidth mt="md">
            Change Password
          </Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
```

**Step 2: Verify the page renders (when authenticated)**

```bash
cd apps/login && pnpm dev
```

Navigate to `http://localhost:6060/change-password`. If not authenticated, you should be redirected to `/login`. If authenticated, the change password form should render.

**Step 3: Commit**

```bash
git add apps/login/src/routes/_authed/change-password.tsx
git commit -m "feat(login): add change password page"
```

---

## Task 9: Add User Profile Route

**Files:**

- Create: `apps/login/src/routes/_authed/profile.tsx`

**Step 1: Create the profile page**

The profile page loads user data via the auth guard's route context, then provides a form to edit name, nickname, email, and avatar.

```tsx
// apps/login/src/routes/_authed/profile.tsx
import { createFileRoute } from "@tanstack/react-router";
import {
  Button,
  Stack,
  TextInput,
  Avatar,
  Group,
  FileButton,
  Alert,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

export const Route = createFileRoute("/_authed/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm({
    initialValues: {
      name: user.name ?? "",
      email: user.email ?? "",
    },
  });

  const handleSubmit = async (values: { name: string; email: string }) => {
    setError(null);
    setSuccess(false);

    try {
      await authClient.updateUser({
        name: values.name,
      });

      if (values.email !== user.email) {
        await authClient.changeEmail({
          newEmail: values.email,
        });
      }

      setSuccess(true);
    } catch {
      setError("Failed to update profile.");
    }
  };

  return (
    <AuthCard title="Your Profile" subtitle="Manage your account details" width={420}>
      {success && (
        <Alert color="green" mb="md">
          Profile updated successfully.
        </Alert>
      )}
      {error && (
        <Alert color="red" mb="md">
          {error}
        </Alert>
      )}
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <Group justify="center">
            <Avatar src={user.image} size="xl" radius="xl" />
          </Group>

          <TextInput
            label="Full Name"
            placeholder="Your full name"
            required
            {...form.getInputProps("name")}
          />

          <TextInput
            label="Email"
            placeholder="your@email.com"
            required
            {...form.getInputProps("email")}
          />

          <Button type="submit" fullWidth mt="md">
            Save Changes
          </Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
```

**Step 2: Verify the page renders (when authenticated)**

```bash
cd apps/login && pnpm dev
```

Navigate to `http://localhost:6060/profile`. If authenticated, the profile form should show pre-filled with user data.

**Step 3: Commit**

```bash
git add apps/login/src/routes/_authed/profile.tsx
git commit -m "feat(login): add user profile page"
```

---

## Task 10: Add Onboarding Route

**Files:**

- Create: `apps/login/src/routes/onboarding.tsx`

**Step 1: Create the onboarding page**

This handles invite-code-based registration. The invite code can come from a URL search param or be entered manually.

```tsx
// apps/login/src/routes/onboarding.tsx
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Button,
  Stack,
  TextInput,
  PasswordInput,
  Alert,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { AuthCard } from "../components/AuthCard";

const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_AUTH_BASE_URL || "http://localhost:6060",
});

interface OnboardingFormValues {
  inviteCode: string;
  email: string;
  fullName: string;
  nickname: string;
  password: string;
  confirmPassword: string;
}

export const Route = createFileRoute("/onboarding")({
  component: OnboardingPage,
});

function OnboardingPage() {
  const { code } = Route.useSearch<{ code?: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const form = useForm<OnboardingFormValues>({
    initialValues: {
      inviteCode: code ?? "",
      email: "",
      fullName: "",
      nickname: "",
      password: "",
      confirmPassword: "",
    },
    validate: {
      inviteCode: (value) =>
        value.length < 1 ? "Invite code is required" : null,
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : "Invalid email address",
      fullName: (value) =>
        value.length < 1 ? "Full name is required" : null,
      nickname: (value) =>
        value.length < 1 ? "Nickname is required" : null,
      password: (value) =>
        value.length < 8 ? "Password must be at least 8 characters" : null,
      confirmPassword: (value, values) =>
        value !== values.password ? "Passwords do not match" : null,
    },
  });

  const handleSubmit = async (values: OnboardingFormValues) => {
    setError(null);

    try {
      // TODO: Validate invite code via server function
      // TODO: Create user and add to org via server function
      await authClient.signUp.email({
        email: values.email,
        password: values.password,
        name: values.fullName,
      });
      navigate({ to: "/login" });
    } catch {
      setError("Registration failed. The invite code may be invalid or expired.");
    }
  };

  return (
    <AuthCard
      title="Welcome to OpenYak"
      subtitle="Complete your registration"
      width={420}
    >
      {error && (
        <Alert color="red" mb="md">
          {error}
        </Alert>
      )}
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <TextInput
            label="Invite Code"
            placeholder="Enter your invite code"
            required
            key={form.key("inviteCode")}
            {...form.getInputProps("inviteCode")}
          />
          <TextInput
            label="Email"
            placeholder="your@email.com"
            required
            key={form.key("email")}
            {...form.getInputProps("email")}
          />
          <TextInput
            label="Full Name"
            placeholder="Your full name"
            required
            key={form.key("fullName")}
            {...form.getInputProps("fullName")}
          />
          <TextInput
            label="Nickname"
            placeholder="What should we call you?"
            required
            key={form.key("nickname")}
            {...form.getInputProps("nickname")}
          />
          <PasswordInput
            label="Password"
            placeholder="At least 8 characters"
            required
            key={form.key("password")}
            {...form.getInputProps("password")}
          />
          <PasswordInput
            label="Confirm Password"
            placeholder="Repeat your password"
            required
            key={form.key("confirmPassword")}
            {...form.getInputProps("confirmPassword")}
          />
          <Button type="submit" fullWidth mt="md">
            Create Account
          </Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
```

**Step 2: Verify the page renders**

```bash
cd apps/login && pnpm dev
```

Navigate to `http://localhost:6060/onboarding`. Verify the form renders. Try `http://localhost:6060/onboarding?code=ABC123` and verify the invite code field is pre-filled.

**Step 3: Commit**

```bash
git add apps/login/src/routes/onboarding.tsx
git commit -m "feat(login): add onboarding page with invite code registration"
```

---

## Task 11: Add Index Redirect

**Files:**

- Create: `apps/login/src/routes/index.tsx`

**Step 1: Create index route that redirects to login**

The root `/` should redirect to `/login` since there's no landing page in the login app.

```tsx
// apps/login/src/routes/index.tsx
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/login" });
  },
});
```

**Step 2: Verify redirect works**

```bash
cd apps/login && pnpm dev
```

Navigate to `http://localhost:6060/`. Should redirect to `http://localhost:6060/login`.

**Step 3: Commit**

```bash
git add apps/login/src/routes/index.tsx
git commit -m "feat(login): add index redirect to login page"
```

---

## Task 12: Verify Full Build and Type Check

**Step 1: Run type check**

```bash
cd apps/login && pnpm tsc --noEmit
```

Expected: No type errors.

**Step 2: Run build**

```bash
cd apps/login && pnpm build
```

Expected: Build completes successfully.

**Step 3: Test all routes manually**

Start dev server and verify each route loads:
- `http://localhost:6060/` → redirects to `/login`
- `http://localhost:6060/login` → login form
- `http://localhost:6060/login?orgId=abc` → login form (orgId captured for post-login)
- `http://localhost:6060/login?returnUrl=http://example.com` → login form (returnUrl captured for post-login redirect)
- `http://localhost:6060/forgot-password` → forgot password form
- `http://localhost:6060/reset-password?token=test` → reset password form
- `http://localhost:6060/reset-password` → invalid link message
- `http://localhost:6060/onboarding` → registration form
- `http://localhost:6060/onboarding?code=ABC` → registration form with code pre-filled
- `http://localhost:6060/change-password` → redirects to `/login` (not authenticated)
- `http://localhost:6060/profile` → redirects to `/login` (not authenticated)

**Step 4: Commit any fixes**

```bash
git add -A
git commit -m "chore(login): verify build and fix any issues"
```

---

## Summary

| Task | Description | Files |
|------|-------------|-------|
| 1 | Install dependencies | package.json |
| 2 | Restructure to TanStack Start | vite.config.ts, wrangler.json, tsconfig.json, app.tsx, router.tsx, __root.tsx, login.tsx |
| 3 | Server auth functions | server/auth.ts, routes/api/auth/$.tsx |
| 4 | AuthCard component | components/AuthCard.tsx, refactor login.tsx |
| 5 | Forgot password page | routes/forgot-password.tsx |
| 6 | Reset password page | routes/reset-password.tsx |
| 7 | Auth guard layout | routes/_authed.tsx |
| 8 | Change password page | routes/_authed/change-password.tsx |
| 9 | User profile page | routes/_authed/profile.tsx |
| 10 | Onboarding page | routes/onboarding.tsx |
| 11 | Index redirect | routes/index.tsx |
| 12 | Verify full build | — |

## Known TODOs for Later

- **Org picker after login** — requires organizations + organization_members tables from Phase 1
- **Invite code validation** — requires invite table/API (not yet designed)
- **Nickname field** — requires extending the better-auth user schema
- **Avatar upload** — requires R2 storage integration
- **Email change verification** — depends on better-auth email provider config
- **`authClient.baseURL`** — currently hardcoded to `localhost:6060`, needs env-based config for production

## Next Steps

After this plan is complete:
- Implement Phase 1 foundation (org tables, shared package)
- Add org picker to login flow
- Design invite system
