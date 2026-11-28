# Frame

**A personal film & series tracker — every story you've watched, want to watch, or never want to forget.**

> **Live demo:** _[https://movies-tracker-zeta.vercel.app]_

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Prisma](https://img.shields.io/badge/Prisma-8-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

---

## Screenshots

![Frame landing page — "Remember every story your love."](docs/screenshots/home.webp)

| Dashboard                                                                                | My list                                                                 |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ![Dashboard with continue watching and saved for later](docs/screenshots/dashboard.webp) | ![My list with poster cards and filters](docs/screenshots/my-list.webp) |

| Media details                                                    | Add a movie                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------- |
| ![Media details and edit form](docs/screenshots/media-page.webp) | ![Add a movie modal](docs/screenshots/add-form.webp) |

---

## About

Frame is a quiet, dark-themed home for your watch history. Add a film once, then keep it
moving through a simple lifecycle — planned, watching, completed, delayed, or dropped — with
a score, a poster, and a link to wherever you actually watch it.

The goal was to build something that feels like a personal shelf rather than a database:
large serif headings, a lime accent, posters that fill the card, and a dashboard that shows
one thing worth continuing instead of an overwhelming grid.

---

## Features

**Your library**

- Add movies, series, anime, and short films with title, release year, genre, age rating,
  runtime, and an optional watch link
- Upload a custom poster per title (stored on UploadThing, deletable and replaceable)
- Edit any field later from a dedicated details page
- Delete with a confirmation dialog; the associated poster is cleaned up too

**Tracking**

- Five statuses: `planned`, `watching`, `completed`, `delayed`, `dropped`
- Personal score with a star badge on the poster
- "Save for later" bookmark toggle, with its own shelf on the dashboard
- Change status inline from the card's action menu

**Finding things**

- Debounced title search in the top bar, focused with <kbd>⌘</kbd> + <kbd>K</kbd>
- Filters by type, genre, and status, kept in the URL
- Cursor-based pagination with a "load more" list, so long libraries stay fast

**Dashboard**

- Greeting, a random "continue watching" pick, and a saved-for-later row
- Personal stats: total items, completed views, and hours spent on completed titles

**Accounts**

- Email + password registration with server-side validation
- 30-day sessions backed by a database record, with expired sessions cleaned up on login
- Update display name and change password (which invalidates the current session)

---

## Tech stack

| Layer     | Choice                                                                              |
| --------- | ----------------------------------------------------------------------------------- |
| Framework | Next.js 16 (App Router, Server Actions, React 19)                                   |
| Language  | TypeScript, strict mode                                                             |
| Styling   | Tailwind CSS v4 (CSS-first config), `tw-animate-css`                                |
| UI        | shadcn `base-nova` on Base UI primitives, lucide icons, sonner toasts               |
| Data      | Prisma ORM 8 (contract-first) on PostgreSQL 15+                                     |
| Auth      | Custom HS256 JWT (`jose`) in an httpOnly cookie + session table, `argon2id` hashing |
| Uploads   | UploadThing (`UTApi`, server-side)                                                  |
| Dates     | Temporal (`@js-temporal/polyfill` / `temporal-polyfill`)                            |
| Deploy    | Prisma Composer (Postgres + compute provisioned in code)                            |

---

## Architecture notes

**Server-first mutations.** Every write is a Next.js server action that returns a typed
`FeatureResponse<T>` — `{ isOk, status, errorMessage?, data }`. Client components branch on
`isOk`/`status` instead of throwing, and redirect to `/login` on `401`.

**Contract-first data layer.** `src/prisma/contract.prisma` is the single source of truth.
It compiles to `contract.json` and `contract.d.ts`, which the typed client consumes via
`db.orm.public.<Model>`. Schema changes go through planned migrations with snapshots, not
hand edits. Timestamps are Temporal values at runtime and converted to `Date` at the
server/client boundary.

**Auth without a provider.** Registration hashes with argon2id, then signs a 30-day HS256
token whose `sub` is the user id. The same token is stored in the `Session` table, so
`getSession()` validates both the signature and the database row. A Next 16 proxy guards
`/dashboard`, and layouts re-check the session for nested routes.

**Deployment as code.** `module.ts` provisions PostgreSQL and the app, `service.ts` describes
the compute service and its database dependency, and `src/prisma/composer.ts` declares the
data contract. `db` prefers the Composer service binding and falls back to `DATABASE_URL`.

**Design system.** Tailwind v4 tokens live entirely in `src/app/globals.css` (no
`tailwind.config`). The app ships dark by default, uses Base UI rather than Radix, and
animates the login/register switch with React view transitions.

---

## Data model

| Model       | Purpose                                                                  |
| ----------- | ------------------------------------------------------------------------ |
| `User`      | Account identity and hashed password (`imgUrl` is reserved on the model) |
| `Session`   | One row per issued token, with a 30-day `expiresAt`                      |
| `MediaItem` | A title in a user's library: metadata, status, score, poster, watch link |
| `Status`    | `planned` · `watching` · `completed` · `delayed` · `dropped`             |

---

## Getting started

### Prerequisites

- Node.js 20.9+ (required by Next.js 16)
- pnpm 11.21.0 (pinned via `packageManager`)
- PostgreSQL 15+

### Setup

```bash
git clone https://github.com/StanislaM/movies-tracker.git
cd movies-tracker
pnpm install
cp .env.example .env
```

Fill in `.env` (see below), apply the migrations, then start the dev server:

```bash
pnpm migrate
pnpm dev
```

Open `http://localhost:3000`.

### Environment variables

`.env.example` only documents `DATABASE_URL`; the app also needs the three keys below.

| Variable            | Description                                                  |
| ------------------- | ------------------------------------------------------------ |
| `DATABASE_URL`      | PostgreSQL connection string                                 |
| `JWT_SECRET`        | Signing secret for session tokens (import throws if missing) |
| `ARGON_SALT`        | Hex-encoded salt used for argon2id password hashing          |
| `UPLOADTHING_TOKEN` | UploadThing token for poster uploads                         |

### Run with Prisma Composer

`pnpm dev:composer` builds the app, provisions a local Prisma Postgres database, applies the
contract, and serves it through Composer. It exercises the real deployment wiring, but it is
slower than `pnpm dev` for UI work.

---

## Commands

| Command                                    | What it does                                            |
| ------------------------------------------ | ------------------------------------------------------- |
| `pnpm dev`                                 | Next dev server with HMR (direct `DATABASE_URL` mode)   |
| `pnpm dev:composer`                        | Build + run locally through Composer                    |
| `pnpm build`                               | Production build                                        |
| `pnpm lint`                                | ESLint                                                  |
| `pnpm exec tsc --noEmit`                   | Type check (there is no `typecheck` script)             |
| `pnpm contract:emit`                       | Regenerate the contract after editing `contract.prisma` |
| `pnpm migration:plan`                      | Create a migration package and snapshot                 |
| `pnpm migrate`                             | Apply planned migrations                                |
| `pnpm db:init` / `db:update` / `db:verify` | Bootstrap, sync, or verify a database                   |
| `pnpm deploy`                              | Build and deploy to Prisma Compute                      |

After any contract change: `pnpm contract:emit` → `pnpm migration:plan` → `pnpm migrate`.

---

## Project structure

```
src/
├─ app/
│  ├─ (auth)/            # /login and /register with the split-image layout
│  ├─ dashboard/         # home, my-list, my-list/[id]
│  └─ globals.css        # Tailwind v4 theme tokens and animations
├─ components/
│  ├─ ui/                # shadcn base-nova primitives
│  └─ media-item-card.tsx
├─ features/
│  ├─ auth/              # register, login, logout, JWT, sessions
│  ├─ media/             # CRUD, search, save-for-later, pagination
│  └─ user/              # profile name and password
├─ prisma/               # contract, generated types, typed db client
├─ lib/                  # utils, UploadThing client
├─ hooks/                # debounce, media query, date helpers
└─ types.ts              # shared types and domain constants
```

`module.ts`, `service.ts`, and `prisma-composer.config.ts` describe the deployment;
`src/proxy.ts` is the Next 16 route proxy that guards `/dashboard`.

---

## Author

Built by [StanislaM](https://github.com/StanislaM).
