import { Hono } from 'hono'
import { logger } from 'hono/logger'
import type { CloudflareBindings } from './types/env'
import { corsMiddleware } from './middleware/cors'
import { authMiddleware } from './middleware/auth'

import authRoutes from './routes/auth'
import contentTypesRoutes from './routes/content-types'
import fieldsRoutes from './routes/fields'
import entriesRoutes from './routes/entries'
import revisionsRoutes from './routes/revisions'
import mediaRoutes from './routes/media'
import usersRoutes from './routes/users'
import apiKeysRoutes from './routes/api-keys'
import publicRoutes from './routes/public'

const app = new Hono<{ Bindings: CloudflareBindings }>()

// Global middleware
app.use('*', logger())
app.use('*', corsMiddleware)

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }))

// Public routes (no auth)
app.route('/api/v1/public', publicRoutes)

// Auth routes (auth applied per-route)
app.route('/api/v1/auth', authRoutes)

// Protected admin routes (CF Access required)
app.route('/api/v1/content-types', contentTypesRoutes)
app.route('/api/v1', fieldsRoutes)
app.route('/api/v1/entries', entriesRoutes)
app.route('/api/v1', revisionsRoutes)
app.route('/api/v1/media', mediaRoutes)
app.route('/api/v1/users', usersRoutes)
app.route('/api/v1/api-keys', apiKeysRoutes)

// Protected stats endpoint
app.get('/api/v1/stats', authMiddleware, async (c) => {
  const totalEntries = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM entries WHERE deleted_at IS NULL'
  ).first<{ count: number }>()

  const publishedEntries = await c.env.DB.prepare(
    "SELECT COUNT(*) as count FROM entries WHERE status = 'published' AND deleted_at IS NULL"
  ).first<{ count: number }>()

  const draftEntries = await c.env.DB.prepare(
    "SELECT COUNT(*) as count FROM entries WHERE status = 'draft' AND deleted_at IS NULL"
  ).first<{ count: number }>()

  const entriesByType = await c.env.DB.prepare(
    `SELECT ct.id as type_id, ct.name as type_name, COUNT(e.id) as count
     FROM content_types ct
     LEFT JOIN entries e ON e.content_type_id = ct.id AND e.deleted_at IS NULL
     WHERE ct.deleted_at IS NULL
     GROUP BY ct.id`
  ).all()

  const recentEntries = await c.env.DB.prepare(
    `SELECT id, title, slug, status, updated_at, content_type_id
     FROM entries WHERE deleted_at IS NULL
     ORDER BY updated_at DESC LIMIT 5`
  ).all()

  const totalMedia = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM media WHERE deleted_at IS NULL'
  ).first<{ count: number }>()

  const totalTags = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM tags'
  ).first<{ count: number }>()

  return c.json({
    total_entries: totalEntries?.count || 0,
    published_entries: publishedEntries?.count || 0,
    draft_entries: draftEntries?.count || 0,
    entries_by_type: entriesByType.results,
    recent_entries: recentEntries.results,
    total_media: totalMedia?.count || 0,
    total_tags: totalTags?.count || 0,
  })
})

// 404 fallback
app.notFound((c) => {
  return c.json({ error: 'Not found' }, 404)
})

// Error handler
app.onError((err, c) => {
  console.error('Unhandled error:', err)
  return c.json({ error: 'Internal server error' }, 500)
})

export default app
