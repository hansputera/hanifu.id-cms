# Hanifu CMS

A custom, adaptive, self-hosted headless CMS built for hanifu.id. Replaces the Markdown-based content system with a dynamic, schema-flexible CMS powered by Cloudflare D1, R2, and Access.

## Tech Stack

| Component | Technology |
|-----------|-----------|
| API | Hono on Cloudflare Workers |
| Database | Cloudflare D1 (SQLite) |
| Media | Cloudflare R2 |
| Auth | Cloudflare Access (JWT) |
| Admin | React 19 + shadcn/ui + TanStack Router/Query |
| Monorepo | Turborepo + pnpm workspaces |
| Image Processing | Sharp |
| Search | D1 FTS5 + Pagefind (hybrid) |

## Project Structure

```
hanifu-id-cms/
├── apps/
│   ├── api/            # Hono REST API (Cloudflare Worker)
│   └── admin/          # React admin dashboard
├── packages/
│   └── shared/         # Shared TypeScript types
├── scripts/            # Migration scripts
├── turbo.json
└── pnpm-workspace.yaml
```

## Quick Start

```bash
# Install dependencies
pnpm install

# Create D1 database
cd apps/api
wrangler d1 create hanifu-cms
# Copy database_id to wrangler.jsonc

# Run migrations locally
wrangler d1 migrations apply hanifu-cms --local

# Start dev servers
pnpm dev
```

## Development

- **API**: http://localhost:8787 (Hono via Wrangler)
- **Admin**: http://localhost:5173 (Vite dev server)

## Deployment

```bash
# Deploy API to Cloudflare Workers
cd apps/api
wrangler deploy

# Build and deploy admin
cd apps/admin
pnpm build
# Admin static files are served from the same Worker
```

## Environment Variables

| Variable | Description |
|----------|------------|
| `CF_ACCESS_TEAM_DOMAIN` | Cloudflare Access team name |
| `CF_ACCESS_AUD` | Application Audience (AUD) tag |

## Migration from Markdown

```bash
# Set CONTENT_DIR to your hanifu.id repo's content directory
CONTENT_DIR=../hanifu.id/src/content/posts npx tsx scripts/migrate-content.ts --env=local

# Apply migration
cd apps/api
wrangler d1 migrations apply hanifu-cms --local
```

## License

MIT
