# Linkchar Next Template

Production-ready Next.js starter template by **Linkchar**, pre-configured with a robust tech stack, strict conventions, and scalable architecture. Includes a complete authentication flow, route protection, error tracking, and analytics out of the box.

## Tech Stack

| Category | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 + React Compiler + TypeScript |
| Styling | Tailwind CSS 3 + SASS (indented `.sass` syntax) |
| UI Library | PrimeReact 10 + PrimeIcons 7 |
| State Management | Zustand 5 |
| Forms | Formik + Yup |
| Animations | Framer Motion (`LazyMotion` + `m`) |
| 3D | Three.js |
| Data Fetching | SWR + custom `customFetch` wrapper |
| Auth | JWT sessions encrypted with AES-GCM via the Web Crypto API |
| Error Tracking | Sentry (session replays, performance monitoring, source maps) |
| Analytics | Microsoft Clarity |
| Testing | Cypress 15 (E2E) |
| Linting | ESLint 10 (flat config) + Husky git hooks |
| Package Manager | pnpm |
| Node | see `package.json` → `engines` |

## Getting Started

### Prerequisites

- Node.js and pnpm — the required versions are in `package.json` → `engines`, and pnpm enforces them on install. Check with `node -p "require('./package.json').engines"`.

### Installation

```bash
pnpm install
```

### Initialize the project (once)

A fresh clone is a **template**, not a product: two guards (the Husky `pre-commit` hook and a Claude `PreToolUse` hook) block commits and edits until the project is initialized. Run the skill once, from Claude Code, with the product display name:

```text
/init-project Acme Dashboard
```

It renames every product-identity reference, generates `.env.local` with a fresh `AUTH_SECRET`, resets the version, disarms both guards and creates the first commit. Template maintainers bypass the guards with `LINKCHAR_TEMPLATE_DEV` (see `CLAUDE.md`).

### Environment Variables

Copy the example file and fill in the required values:

```bash
cp .env.example .env.local   # `.env` also works — `.env.local` wins on conflict, in Next and in Cypress
```

| Variable | Side | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_DOMAIN` | Client | Frontend URL |
| `NEXT_PUBLIC_API_URL` | Client | Backend API URL |
| `NEXT_PUBLIC_MEDIA_URL` | Client | Media/bucket URL |
| `NEXT_PUBLIC_APP_ENV` | Client | `development`, `staging`, or `production` |
| `NEXT_PUBLIC_CLARITY_ID` | Client | Microsoft Clarity tracking ID |
| `AUTH_SECRET` | Server | 32-char secret for AES-GCM session encryption |
| `AUTH_DEFAULT_USER` | Server | Default test user (dev only) |
| `AUTH_DEFAULT_PASSWORD` | Server | Default test password (dev only) |
| `MAILSLURP_API_KEY` | Server | MailSlurp API key (E2E email testing) |
| `SENTRY_ORG` | Build | Sentry organization slug |
| `SENTRY_PROJECT` | Build | Sentry project name |
| `SENTRY_AUTH_TOKEN` | Build | Sentry auth token (source map upload) |
| `NEXT_PUBLIC_SENTRY_DSN` | Client | Sentry DSN |

### Development

```bash
pnpm start
```

### Build

```bash
pnpm build
```

### Lint & Type Check

```bash
pnpm run lint-check       # ESLint
pnpm run lint-check --fix # ESLint with auto-fix
pnpm run type-check       # TypeScript type checking
pnpm run check            # Both
```

### Testing

```bash
pnpm run test-open  # Cypress interactive mode
pnpm run test-run   # Cypress headless mode
```

### All Scripts

| Script | Description |
| --- | --- |
| `pnpm start` | Start development server |
| `pnpm build` | Production build |
| `pnpm run serve` | Build + start production server |
| `pnpm run check` | Run ESLint + TypeScript type check |
| `pnpm run lint-check` | ESLint only |
| `pnpm run type-check` | TypeScript type check only |
| `pnpm run type-check:test` | TypeScript type check of the Cypress specs and `cypress.config.ts` (not part of `check`) |
| `pnpm run analyze` | Bundle analysis (`next experimental-analyze`) — output in `.next/diagnostics/analyze/` |
| `pnpm run prepare` | Installs the Husky hooks (runs automatically after `pnpm install`) |
| `pnpm run test-open` | Cypress interactive mode |
| `pnpm run test-run` | Cypress headless mode |
| `pnpm run clean` | Remove `.next`, `node_modules`, and lockfile |
| `pnpm run nuke` | Clean + reinstall + rebuild from scratch |

## Project Structure

```text
src/
├── api/              # API functions using customFetch
├── app/              # Next.js App Router (pages, layouts, API routes)
│   ├── (auth-layout)/    # Auth route group (login, signup, password recovery)
│   ├── api/auth/         # Auth API routes (login, logout, me, refresh)
│   ├── dashboard/        # Protected dashboard routes
│   └── ...
├── assets/           # Static files (fonts/, icons/, images/, videos/)
├── components/       # Reusable UI components (each in its own folder)
│   ├── inputs/           # Input components (InputContainer, InputError)
│   └── modals/           # Modal components (LoadingModal, StateModal, Toasts)
├── constants/        # App constants (auth.ts, env.ts)
├── cypress/          # E2E tests, fixtures, and utilities
├── hooks/            # Custom React hooks (usePersistentTimer, useTableParams, ...)
├── layouts/          # Layout components (AuthLayout, DashboardLayout, GeneralLayout)
├── providers/        # React providers (ProvidersContainer, ModalsProvider)
├── screens/          # Page-level components
│   └── auth/             # Auth screens (Login, Signup, PasswordRecovery, ...)
├── stores/           # Zustand stores (modalStore, userStore)
├── styles/           # Global SASS styles (index.sass, general.sass, mixins.sass)
├── types/            # TypeScript type definitions
└── utils/            # Utility functions (crypto, validation, auth helpers)
```

### Architecture

- **Pages** (`src/app/**/page.tsx`) are thin wrappers — they export metadata and render a Screen component.
- **Screens** (`src/screens/`) contain all page logic and UI.
- **Layouts** (`src/layouts/`) handle shared layout structure, delegated from App Router layout files.
- **Components** (`src/components/`) are reusable, each in its own folder with colocated `.sass` styles.

## Authentication

The template includes a complete, production-ready auth system:

### Auth Screens

| Screen | Route | Description |
| --- | --- | --- |
| Login | `/login` | Email/password login |
| Signup | `/signup` | Account creation |
| Email Validation | `/signup/email-validation/[email]` | Email verification |
| Signup Confirmation | `/signup/confirmation/[token]` | Registration confirmation |
| Password Recovery | `/password-recovery` | Request password reset |
| Password Recovery Confirmation | `/password-recovery/confirmation/[token]/[email]` | Reset with token |
| Change Password | `/change-password` | Change current password |
| Change Password Confirmation | `/change-password/confirmation/[token]` | Confirm password change |

### How It Works

1. **Login**: Credentials are sent to `/api/auth/login`, which calls the backend, receives JWT tokens, encrypts the session with AES-GCM, and sets an httpOnly cookie (`linkchar-session`).
2. **Token Refresh**: On 401 responses, `customFetch` automatically refreshes the access token via `/api/auth/refresh`. The user is logged out only when the backend rejects the refresh token (400, 401 or 403); a 429, a 5xx or a network error keeps the session and the caller gets `ok: false`.
3. **Multi-tab Sync**: A non-httpOnly listener cookie (`linkchar-listener`) is polled every 2 seconds to detect auth changes across browser tabs. When it changes, the app asks the server whether the current page now redirects: if it does, the document reloads in full; otherwise `router.refresh()` updates it in place, keeping what the user typed.
4. **Route Protection**: Middleware (`src/proxy.ts`) enforces access control:
   - **Auth routes** (`/login`, `/signup`, etc.) — redirect authenticated users to `/dashboard`. Exception: the email links that verify an address or recover a password work with or without a session; recovering a password logs out whoever was logged in
   - **Protected routes** (`/dashboard`, etc.) — redirect unauthenticated users to `/login`
   - **Public routes** (`/`, `/sentry-example-page`) — accessible to everyone
5. **Email links**: The backend's emails link to Spanish paths (`/registro/validar-email/…`, `/recuperar-contrasena/confirmar/…`, `/cambiar-contrasena/confirmar/…`). `redirects` in `next.config.ts` maps them to the routes above; update it if you rename those routes.

## Error Tracking (Sentry)

Sentry is fully integrated with environment-aware configuration:

- **Development**: Disabled entirely
- **Staging**: 100% trace sample rate, replays only for sessions with an error, user PII sent
- **Production**: 10% trace sample rate, replays only for sessions with an error
- **Ad-blocker bypass**: Tunnel route at `/monitoring`
- **Source maps**: Automatically uploaded during build
- **Privacy**: Text masking and media blocking in production replays
- **Noise filter** (`src/utils/sentryNoise.ts`): errors nobody can act on never leave the browser or the server, so they don't open issues

### What the noise filter drops

| Where | Mechanism | What |
| --- | --- | --- |
| Browser | `ignoreErrors` (`CLIENT_IGNORE_ERRORS`) | Bridges of in-app browsers and WebViews (Facebook, Instagram, SnapTube), globals injected by alternative browsers, version skew after a deploy (`ChunkLoadError`, Turbopack's missing module factory, unknown Server Action), the Replay bundle blocked by an ad blocker |
| Browser | `denyUrls` (`CLIENT_DENY_URLS`) | Errors thrown inside a browser extension (`chrome-extension://`, `moz-extension://`, `safari-web-extension://`…) |
| Browser | `thirdPartyErrorFilterIntegration` | Errors with no frame from our bundles: inline or injected scripts, third-party widgets. The build tags our chunks with `applicationKey` (`SENTRY_APPLICATION_KEY`) |
| Browser | `noiseFilterIntegration` | Headless and bot runtimes (frames from `ext:`, `file://`, `pptr:`) and failed fetches to a host that is not ours |
| Server / edge | `ignoreErrors` (`SERVER_IGNORE_ERRORS`) | Malformed multipart POSTs, unknown or malformed Server Action ids, Next's `Expected RSC response, got text/plain` |

`Invalid Server Actions request.`, `Body exceeded … limit` and `URIError` are reported on purpose: they can be a real misconfiguration or a real user.

### Adding a noise pattern

1. Start from a real event: the exact value, and evidence that the cause is outside our code.
2. Write an anchored, specific regex (`^…$`). Never a generic phrase such as `TypeError`, `undefined is not an object` or a bare `Failed to fetch`: `ignoreErrors` doesn't look at the stack, so it would hide our own bugs too.
3. Browser goes in `CLIENT_IGNORE_ERRORS`, server and edge in `SERVER_IGNORE_ERRORS`, an extension or injected-script URL in `CLIENT_DENY_URLS`.
4. Check it against the real value and against a similar message of ours that must still be reported.

The browser reports a failed fetch only when its host is ours: the page's host, `NEXT_PUBLIC_DOMAIN`, `NEXT_PUBLIC_API_URL` or `NEXT_PUBLIC_MEDIA_URL`. If the browser calls another service of ours (Supabase, a second API), add its URL to `noiseFilterIntegration([...])` in `src/instrumentation-client.ts`, or its failures will be dropped as third-party.

## Git Hooks (Husky)

| Hook | Action |
| --- | --- |
| `pre-commit` | Refuses to commit until `/init-project` has run, then `lint-staged` (ESLint on staged files) + `pnpm run type-check` — blocks on errors, never on warnings |
| `pre-push` | Runs `pnpm build` — blocks push if build fails |

## Claude Code Skills

The [Claude Code](https://claude.com/claude-code) skills that automate the most common scaffolding tasks are not stored in this repo: they ship in the `linkchar-next` plugin of the private `Linkcharsoft/linkchar-claude-plugins` marketplace, which `.claude/settings.json` enables. Once per machine, run `gh auth login && gh auth setup-git`; once per clone, run `claude plugin install linkchar-next@linkchar --scope project`. Invoke the skills with a slash command:

| Skill | Purpose |
| --- | --- |
| `/init-project` | Initialize a fresh clone into a product (rename, `.env.local` + `AUTH_SECRET`, first commit) — run once, before anything else |
| `/new-screen` | Generate a Screen component + colocated `.sass` + page wrapper, updating `src/proxy.ts` when needed |
| `/new-table` | Scaffold a full paginated DataTable screen (types + API client + screen with `useTableParams` + filters + page wrapper) |
| `/new-component` | Generate a reusable component folder (`.tsx` + `.sass`) following project conventions |
| `/new-hook` | Generate a custom React hook in `src/hooks/` with the `use` prefix, default export, and `'use client'` when needed |
| `/new-store` | Generate a Zustand store in `src/stores/` with `create<StoreType>()` and `useXxxStore` default export |
| `/new-modal` | Wire up a new modal type across `modalStore`, the component file, and `ModalsProvider` |
| `/new-skeleton` | Create a skeleton loader sibling for an existing component or screen using `SkeletonBlock` |
| `/new-api-resource` | Manually scaffold a single API resource (`src/api/{resource}.ts`) — types interleaved with `customFetch`-based handlers, token-last for authenticated endpoints. Use when there is NO OpenAPI spec |
| `/openapi-import` | Orchestrate the API + hooks layer from a full OpenAPI 3.x YAML spec: spec validation → handlers per tag → SWR hooks for GETs → code validation. Use AFTER `/figma-design-import` |
| `/figma-design-import` | Orchestrate a full Figma-to-code import: tokens → assets → components → layouts → screens → validation → template chrome |
| `/claude-design-import` | Same pipeline from a Claude Design canvas (an Artifact of type "Design", read from its URL), extracted locally by `unpack.mjs` |

The conventions these skills enforce live in the plugin's `CONVENTIONS.md`; `CLAUDE.md` describes the project itself.

### Figma MCP Integration

The repo includes a `.mcp.json` that wires Claude Code to the Figma Dev Mode MCP server at `http://127.0.0.1:3845/mcp`. For any Figma skill (`/figma-design-import`, `figma:*`) to work, you must have:

1. **Figma desktop app** running on the same machine (web Figma does not expose the MCP server).
2. **Dev Mode MCP enabled** in Figma: `Preferences → Enable Dev Mode MCP Server` (requires a Figma seat with Dev Mode access).

If the connection to `127.0.0.1:3845` fails, the skill errors out on the first MCP call — start Figma desktop and retry.

## Conventions

- **Styling**: Tailwind-first. Move to SASS (`.sass` indented syntax) when an element has visual appearance classes (colors, borders, `text-*`, `hover:`) or accumulates 6+ classes of any kind.
- **Typography**: Custom classes — `text-{weight}-{size}` (e.g., `text-bold-24`, `text-medium-16`).
- **BEM in SASS**: `.ComponentName__Element--Modifier`.
- **React Compiler**: Enabled in `next.config.ts` — never wrap components in `memo()`, `useMemo`, or `useCallback`; the compiler memoizes automatically.
- **Imports**: `@/` path alias. Type imports use `import type { X }`.
- **Exports**: Default exports for components, hooks, and stores.
- **Animations**: `m` from framer-motion with `LazyMotion` (never `motion`).
- **Modals/Toasts**: Managed globally via `useModalStore` (Zustand).
- **Env vars**: Always import from `@/constants/env`, never use `process.env` directly.
- **PrimeReact**: Use PrimeReact components for inputs; PrimeIcons for icons.

## Commit Convention

```text
[ TYPE ] Description
```

| Type | Usage |
| --- | --- |
| `FEATURE` | New functionality or screen |
| `ADD` | New file, config, or asset |
| `UPDATE` | Enhancement to existing functionality |
| `FIX` | Bug fix |
| `REFACTOR` | Code restructuring without behavior change |
| `STYLE` | Visual/styling changes only |
| `CHORE` | Config, dependencies, tooling |

## License

Proprietary — Linkchar.
