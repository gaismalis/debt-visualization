# Debt payoff

Personal web app for planning and tracking an aggressive debt payoff: enter income, your own
Bills/Expenses categories and debts, set a monthly target, log real payments, and see where the
money goes month by month in a stacked "budget flow" chart. A sandbox lets you try other monthly
payments and one-off lump sums without changing saved data.

Specs and design live in `openspec/` (see `openspec/changes/add-debt-tracking-app/`).

## Getting started

Prerequisites: Node.js 22+, pnpm (`corepack enable pnpm`).

```bash
pnpm install
pnpm hash-password                  # prompts for your password, writes .env.local
pnpm db:migrate                     # creates data/app.db (also runs automatically on start)
pnpm dev                            # http://localhost:3000
```

`.env.local` must contain `APP_PASSWORD_HASH` (see `.env.example`). The hash is stored
base64-encoded so `.env` loaders don't mangle the `$` signs in it.

## Tests

```bash
pnpm test         # unit + integration (Vitest)
pnpm test:e2e     # end-to-end (Playwright; builds the app, uses a throwaway data/e2e.db)
pnpm lint
pnpm typecheck
```

First E2E run on a machine: `pnpm exec playwright install chromium`.

## Docker

```bash
docker build -t debt-payoff .
pnpm hash-password --print            # prints APP_PASSWORD_HASH=...
docker run -d --name debt-payoff -p 3000:3000 \
  -e APP_PASSWORD_HASH=<value from above> \
  -v debt-payoff-data:/app/data debt-payoff
```

Data lives in the `debt-payoff-data` volume (`/app/data/app.db`); migrations run on start.
Put it behind HTTPS, or add `-e COOKIE_SECURE=false` for local plain-HTTP use only.

## Data and backup

All data is one SQLite file: `data/app.db` (override with `DATABASE_PATH`). Back it up by
copying the file while the app is stopped, or with `sqlite3 data/app.db ".backup backup.db"`
while it runs.

## Security notes

- Single user, one password. Sessions last 30 days; 10 failed sign-ins in 15 minutes lock
  sign-in for 15 minutes.
- In production the session cookie is `Secure`, so serve the app over HTTPS (for example
  behind a reverse proxy). Only set `COOKIE_SECURE=false` for local, plain-HTTP use.
