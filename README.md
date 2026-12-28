# URL Shortener Frontend

Static frontend built with **Astro 7**, **Tailwind CSS v4**, and **DaisyUI v5**, connecting to the NestJS URL Shortener API (`../urlshortener/`).

## Pages & Features

- **`/` (`src/pages/index.astro`):** Shorten URLs anonymously or while signed in, with optional custom aliases and clipboard copy feedback.
- **`/login` (`src/pages/login.astro`):** User login using `HttpOnly`, `SameSite=Lax` cookies and redirecting to `/dashboard`.
- **`/register` (`src/pages/register.astro`):** Account registration.
- **`/dashboard` (`src/pages/dashboard.astro`):** Authenticated link management table with safe DOM rendering, edit modal (title, description, expiry, active status), delete confirmation, and automatic `401` single-flight refresh via `src/lib/auth.ts`.

## Prerequisites

- **Node.js `>= 22.12.0`**
- **`pnpm`** (or `npm`)
- Running backend API (`../urlshortener/`) listening on port `3000` (default)

## Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```

2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   For local development:
   ```env
   PUBLIC_API_URL=http://localhost:3000/api/v1
   ```

   > **Important for Production:** Astro/Vite embeds `PUBLIC_API_URL` directly into the static JavaScript bundle at build time. `pnpm build` runs `scripts/check-prod-env.mjs` and fails closed if `PUBLIC_API_URL` is missing, uses `http://`, or points to `localhost`. Always pass your production HTTPS origin:
   > ```bash
   > PUBLIC_API_URL=https://go.yourdomain.com/api/v1 pnpm build
   > ```

## Available Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Start Astro development server on `http://localhost:4321` |
| `pnpm build` | Validate production `https://` `PUBLIC_API_URL` and build `dist/` |
| `pnpm build:local` | Build `dist/` allowing local `http://localhost` API URL for `pnpm preview` |
| `pnpm preview` | Preview the built `dist/` bundle locally |
| `pnpm check` | Type-check `.astro` and `.ts` files with `astro check` *(requires `@astrojs/check`, `typescript`, `@types/node`)* |
| `pnpm test` | Run unit tests in `src/lib/*.test.ts` via Node's built-in test runner |

## Type-Checking & Testing Setup

If `@astrojs/check`, `typescript`, and `@types/node` are not yet installed in `devDependencies`, install them once:

```bash
pnpm add -D @astrojs/check typescript @types/node
pnpm check
pnpm test
PUBLIC_API_URL=https://go.yourdomain.com/api/v1 pnpm build
```
