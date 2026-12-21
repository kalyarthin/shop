# AGENTS.md

## Project Overview

`Shop` is a Next.js + TypeScript web application.
<!-- Update this section with a brief description of the store/app features and key integrations once initialized. -->

## Directory Structure

> **Note:** Placeholder structure for a Next.js App Router project—update once the project is scaffolded.

```text
.
├── src/
│   ├── app/          # Next.js App Router pages, layouts, and route handlers
│   ├── components/   # Reusable UI components
│   └── lib/          # Shared utilities, API clients, and types
├── public/           # Static assets
└── tests/            # Automated tests
```

## Common Commands

> **Note:** Verify these scripts against `package.json` once initialized (adjust `npm` to `pnpm`/`yarn`/`bun` if applicable).

| Task | Command |
| :--- | :--- |
| Install dependencies | `npm install` |
| Run locally / dev | `npm run dev` |
| Build | `npm run build` |
| Lint | `npm run lint` |
| Type-check | `npx tsc --noEmit` |
| Run tests | `<test-command>` |

## Architecture & Key Patterns

- Use Next.js App Router conventions (`app/` directory, Server Components by default, `'use client'` only where interactivity or browser APIs are required).
- Keep business logic and data fetching out of UI components where practical; place shared helpers and types in `src/lib/`.
- Validate external inputs and route handler payloads at boundaries.

## Coding Conventions

- Use TypeScript in strict mode; avoid `any` unless explicitly justified.
- Follow existing patterns in surrounding files before introducing new abstractions.
- Keep changes minimal, focused, and well-typed.
- Add or update tests for every behavior change or bug fix.

## Guardrails

- Never commit secrets, `.env*` files, or credentials.
- Do not modify generated files (`.next/`, `out/`) or lockfiles manually.
- Verify `npm run lint`, type-checking, and tests pass before concluding a task.
