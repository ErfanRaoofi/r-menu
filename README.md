# Restaurant Menu Platform

Nx monorepo: public menu (`web-app`), admin panel (`admin-app`), NestJS API (`api`), Prisma + PostgreSQL.

## Stack

- Angular 22 + ACoreX + Tailwind 4
- NestJS + Prisma 6 + PostgreSQL
- Socket.io for waiter calls / order updates
- Multi-tenant restaurants via `slug` (`/r/:slug`)

## Prerequisites

- Node.js 20+
- PostgreSQL 16 (Docker Compose file included; requires Docker Desktop)

```bash
docker compose up -d
```

If Docker is unavailable, create a local DB matching `.env`:

```
postgresql://menu:menu@localhost:5432/menu
```

## Setup

```bash
cp .env.example .env
npm install
export NODE_OPTIONS="--use-system-ca"   # if Prisma engine download fails on corporate SSL
npm run prisma:generate
npm run db:setup
```

Seed credentials:

- Email: `admin@menu.local`
- Password: `Admin123!`
- Demo restaurant slug: `demo-cafe`
- Tables: `T1`, `T2`

## Run

```bash
npm run start:api      # http://localhost:3000/api
npm run start:web      # http://localhost:4200
npm run start:admin    # http://localhost:4300
```

Useful URLs:

- Public menu: http://localhost:4200/r/demo-cafe
- Table context (call + order): http://localhost:4200/r/demo-cafe/table/T1
- Admin login: http://localhost:4300/login

## Workspace layout

```
apps/web-app
apps/admin-app
apps/api
libs/web/app-layout
libs/web/feature-menu
libs/web/feature-order-status
libs/admin/...
libs/shared/domain
libs/shared/api-client
libs/data-access/prisma
libs/ui/styles
libs/ui/acorex-setup
```



npx nx g @nx/angular:library --name=admin-feature-login --directory=libs/admin/feature-login --standalone --style=css --unitTestRunner=none --linter=none --importPath=@menu/admin-feature-login --tags=type:feature,scope:admin --prefix=menu --no-interactive

npx nx g @nx/angular:library --name=app-layout --directory=libs/admin/app-layout --standalone --style=css --unitTestRunner=none --linter=none --importPath=@menu/app-layout --tags=type:feature,scope:admin --prefix=menu --no-interactive --changeDetection=OnPush  --skipModule=true --skipTests=true   --viewEncapsulation=None# r-menu
# r-menu


git checkout f-community
git fetch origin
git merge origin/develop


git pull --no-rebase origin develop

git config pull.rebase false


[System.Environment]::SetEnvironmentVariable('NODE_TLS_REJECT_UNAUTHORIZED', '0', 'User')

[System.Environment]::GetEnvironmentVariable('NODE_TLS_REJECT_UNAUTHORIZED', 'User')