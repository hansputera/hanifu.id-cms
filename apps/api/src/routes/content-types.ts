import { Hono } from 'hono'
import type { CloudflareBindings } from '../types/env'
import { authMiddleware } from '../middleware/auth'
import type { ContentType } from '@repo/shared'

const contentTypes = new Hono<{ Bindings: CloudflareBindings }>()

contentTypes.use('*', authMiddleware)

// List content types
contentTypes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT ct.*,
       (SELECT COUNT(*) FROM entries e WHERE e.content_type_id = ct.id AND e.deleted_at IS NULL) as entry_count
     FROM content_types ct
     WHERE ct.deleted_at IS NULL
     ORDER BY ct.created_at ASC`
  ).all()

  return c.json({ data: results })
})

// Get content type with fields
contentTypes.get('/:id', async (c) => {
  const id = c.req.param('id')

  const contentType = await c.env.DB.prepare(
    'SELECT * FROM content_types WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first<ContentType>()

  if (!contentType) {
    return c.json({ error: 'Content type not found' }, 404)
  }

  // Get fields
  const { results: fields } = await c.env.DB.prepare(
    'SELECT * FROM field_definitions WHERE content_type_id = ? ORDER BY sort_order ASC'
  )
    .bind(id)
    .all()

  // Get entry count
  const count = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM entries WHERE content_type_id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first<{ count: number }>()

  return c.json({
    data: { ...contentType, fields, entry_count: count?.count || 0 },
  })
})

// Create content type
contentTypes.post('/', async (c) => {
  const body = await c.req.json<{
    id: string
    name: string
    description?: string
    icon?: string
    slug_pattern?: string
  }>()

  if (!body.id || !body.name) {
    return c.json({ error: 'id and name are required' }, 400)
  }

  // Validate id format (alphanumeric + hyphens)
  if (!/^[a-z0-9-]+$/.test(body.id)) {
    return c.json({ error: 'id must be lowercase alphanumeric with hyphens only' }, 400)
  }

  const existing = await c.env.DB.prepare(
    'SELECT id FROM content_types WHERE id = ?'
  )
    .bind(body.id)
    .first()

  if (existing) {
    return c.json({ error: 'Content type with this id already exists' }, 409)
  }

  await c.env.DB.prepare(
    `INSERT INTO content_types (id, name, description, icon, slug_pattern)
     VALUES (?, ?, ?, ?, ?)`
  )
    .bind(
      body.id,
      body.name,
      body.description || null,
      body.icon || null,
      body.slug_pattern || '{title}'
    )
    .run()

  const created = await c.env.DB.prepare(
    'SELECT * FROM content_types WHERE id = ?'
  )
    .bind(body.id)
    .first()

  return c.json({ data: created }, 201)
})

// Update content type
contentTypes.put('/:id', async (c) => {
  const id = c.req.param('id')
  const body = await c.req.json<{
    name?: string
    description?: string
    icon?: string
    slug_pattern?: string
  }>()

  const existing = await c.env.DB.prepare(
    'SELECT id FROM content_types WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first()

  if (!existing) {
    return c.json({ error: 'Content type not found' }, 404)
  }

  await c.env.DB.prepare(
    `UPDATE content_types SET
       name = COALESCE(?, name),
       description = COALESCE(?, description),
       icon = COALESCE(?, icon),
       slug_pattern = COALESCE(?, slug_pattern),
       updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(body.name, body.description, body.icon, body.slug_pattern, id)
    .run()

  const updated = await c.env.DB.prepare(
    'SELECT * FROM content_types WHERE id = ?'
  )
    .bind(id)
    .first()

  return c.json({ data: updated })
})

// Delete content type (soft)
contentTypes.delete('/:id', async (c) => {
  const id = c.req.param('id')

  // Don't allow deleting built-in types
  if (['post', 'page', 'portfolio', 'license'].includes(id)) {
    return c.json({ error: 'Cannot delete built-in content types' }, 400)
  }

  const existing = await c.env.DB.prepare(
    'SELECT id FROM content_types WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first()

  if (!existing) {
    return c.json({ error: 'Content type not found' }, 404)
  }

  // Check for entries
  const entryCount = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM entries WHERE content_type_id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first<{ count: number }>()

  if (entryCount && entryCount.count > 0) {
    return c.json({ error: 'Cannot delete content type with existing entries' }, 400)
  }

  await c.env.DB.prepare(
    "UPDATE content_types SET deleted_at = datetime('now') WHERE id = ?"
  )
    .bind(id)
    .run()

  return c.json({ success: true })
})

export default contentTypes
