# Development Guide

## Running the Application

### Option 1: Vite Dev Server (with HMR)
For rapid development with hot module reloading:

```bash
pnpm run dev
```

Runs on `http://localhost:6060/` with Vite's development server.

### Option 2: Wrangler Dev Server (Cloudflare Worker)
To test the application as it will run in production on Cloudflare Workers:

```bash
pnpm run build
cd dist/openyak_login
wrangler dev
```

Or as a one-liner:
```bash
pnpm run build && (cd dist/openyak_login && wrangler dev)
```

Runs on `http://localhost:8788/` with full Cloudflare Worker environment including D1 databases.

## Build & Deploy

Build for production:
```bash
pnpm run build
```

Deploy to Cloudflare Workers:
```bash
pnpm run deploy
```

This builds the application and deploys to your Cloudflare project.

## Environment Variables

Create a `.env.local` file with:
- `VITE_AUTH_BASE_URL` - Base URL for authentication service (default: http://localhost:6060)
- `VITE_PROJECTS_SITE_URL` - Base URL for projects site (default: http://localhost:3000)

## Architecture

This is a **TanStack Start** application running on **Cloudflare Workers**:
- **File-based routing** with TanStack Router
- **Server-side rendering** via TanStack Start
- **D1 databases** for persistence
- **Mantine UI** for components

### Key Routes

- `/` - Redirects to /login
- `/login` - Main authentication page with org selection
- `/onboarding` - User registration with invite code
- `/forgot-password` - Password recovery
- `/reset-password` - Password reset with token
- `/_authed/*` - Protected routes (auth guard)
  - `/profile` - User profile management
  - `/change-password` - Change password
- `/api/auth/*` - Authentication API endpoints (better-auth)
