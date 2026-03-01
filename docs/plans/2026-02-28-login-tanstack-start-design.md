# Login App: TanStack Start Migration Design

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

## Goal

Migrate the login app from a Vite SPA to a TanStack Start full-stack app with file-based routing, SSR, server functions, and Mantine UI. Add routes for onboarding, password management, and user profile.

## Architecture

- **Framework:** TanStack Start (Vite + TanStack Router + server functions)
- **UI:** Mantine v8 (NO Tailwind, NO shadcn)
- **Auth:** better-auth with Drizzle adapter on Cloudflare D1
- **Deployment:** Cloudflare Workers
- **Database:** Cloudflare D1 via Drizzle ORM

## Routes

| Route | Auth Required | Purpose |
|---|---|---|
| `/login` | No | Email/password login → org selection → redirect |
| `/onboarding` | No | Invite-code registration (email, full name, nickname, password) |
| `/forgot-password` | No | Enter email to receive password reset link |
| `/reset-password` | No | Set new password (token from email link in URL) |
| `/change-password` | Yes | Enter current + new password |
| `/profile` | Yes | Edit name, nickname, email, avatar |

## Route File Structure

```
src/
├── routes/
│   ├── __root.tsx              # MantineProvider, HTML shell, global layout
│   ├── login.tsx               # Login form → org picker → redirect
│   ├── onboarding.tsx          # Invite code + registration form
│   ├── forgot-password.tsx     # Email input → sends reset link
│   ├── reset-password.tsx      # New password form (token in search params)
│   ├── _authed.tsx             # Auth guard layout (beforeLoad redirect)
│   └── _authed/
│       ├── change-password.tsx # Current + new password form
│       └── profile.tsx         # Edit name, nickname, email, avatar
├── components/
│   ├── AuthCard.tsx            # Shared centered card layout for auth pages
│   └── OrgPicker.tsx           # Org selection after login
├── server/
│   ├── auth.ts                 # better-auth config + server functions
│   └── db.ts                   # Drizzle D1 connection
├── router.tsx                  # Router config with route tree
├── app.tsx                     # TanStack Start app entry
└── routeTree.gen.ts            # Auto-generated route tree
```

## Flow Details

### Login Flow

Search params: `orgId` (optional), `returnUrl` (optional)

1. User enters email + password on `/login`
2. Server function validates credentials via better-auth `signIn.email()`
3. Post-login org resolution:
   - If `orgId` search param is present → skip picker, use that org directly
   - If user belongs to exactly one org → auto-select it
   - If user belongs to multiple orgs → show `OrgPicker` (org logo + name list)
4. Selected `orgId` is stored in the session claim
5. Post-login redirect:
   - If `returnUrl` search param is present → redirect there
   - Otherwise → redirect to the org page on the projects site (`/org/{orgId}`)

### Onboarding Flow
1. User arrives at `/onboarding` (optionally with `?code=xxx` search param)
2. Form fields: invite code, email, full name, nickname, password, confirm password
3. Server function: validate invite code → create user → add to org → create session
4. Redirect to the app

### Password Recovery
1. `/forgot-password`: enter email → server function calls better-auth `forgetPassword()`
2. User receives email with reset link pointing to `/reset-password?token=xxx`
3. `/reset-password`: enter new password + confirm → server function calls better-auth `resetPassword()`
4. Redirect to `/login` with success message

### Change Password (Authenticated)
1. Form: current password, new password, confirm new password
2. Server function calls better-auth `changePassword()`
3. Success notification, stay on page

### Profile (Authenticated)
1. Loader fetches current user data via server function
2. Editable fields: full name, nickname, email, avatar (image upload)
3. Save via server function calling better-auth user update
4. Success notification on save

## Auth Guard Pattern

The `_authed.tsx` layout route uses `beforeLoad` to check for a valid session. If no session exists, it redirects to `/login` with the current location as a `redirect` search param.

```tsx
// _authed.tsx (conceptual)
beforeLoad: async ({ location }) => {
  const user = await getCurrentUser()
  if (!user) throw redirect({ to: '/login', search: { redirect: location.href } })
  return { user }
}
```

Child routes access the user via `Route.useRouteContext()`.

## Shared UI: AuthCard Component

All auth pages share a centered card layout (matching current login design):
- Centered on viewport with light gray background
- Mantine `Paper` with shadow, padding, border radius
- Title + subtitle slot
- Content slot for form fields

## Key Dependencies

**Add:**
- `@tanstack/react-router`
- `@tanstack/react-start`

**Keep:**
- `@mantine/core`, `@mantine/form`, `@mantine/hooks`
- `better-auth`, `drizzle-orm`
- `@cloudflare/vite-plugin`, `vite`, `wrangler`

**Remove:**
- Direct `index.html` entry point (TanStack Start manages the HTML shell via `__root.tsx`)

## Org Selection at Login

After successful credential validation, the server function queries `organization_members` for the user's orgs. If multiple:
- Return the org list to the client
- Client renders `OrgPicker` component
- User selects an org
- Second server function call sets `orgId` in the session

If single org, this step is skipped and the org is auto-selected.

## Prerequisites

- Organization and organization_members tables must exist in the schema (added in Phase 1 plan)
- better-auth session must support `orgId` additional field (added in Phase 1 plan)
