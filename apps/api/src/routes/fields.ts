import { Hono } from 'hono'
import type { CloudflareBindings } from '../types/env'
import { authMiddleware } from '../middleware/auth'
import { uuid } from '../lib/db'
import type { FieldType } from '@repo/shared'

const fields = new Hono<{ Bindings: CloudflareBindings }>()

fields.use('*', authMiddleware)

// List fields for a content type
fields.get('/content-types/:typeId/fields', async (c) => {
  const typeId = c.req.param('typeId')

  const { results } = await c.env.DB.prepare(
    'SELECT * FROM field_definitions WHERE content_type_id = ? ORDER BY sort_order ASC'
  )
    .bind(typeId)
    .all()

  return c.json({ data: results })
})

// Add field to content type
fields.post('/content-types/:typeId/fields', async (c) => {
  const typeId = c.req.param('typeId')
  const body = await c.req.json<{
    field_key: string
    field_type: FieldType
    label: string
    description?: string
    required?: boolean
    default_value?: string
    options?: string
    validation?: string
    sort_order?: number
  }>()

  if (!body.field_key || !body.field_type || !body.label) {
    return c.json({ error: 'field_key, field_type, and label are required' }, 400)
  }

  // Verify content type exists
  const ct = await c.env.DB.prepare(
    'SELECT id FROM content_types WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(typeId)
    .first()

  if (!ct) {
    return c.json({ error: 'Content type not found' }, 404)
  }

  // Check field_key uniqueness
  const existing = await c.env.DB.prepare(
    'SELECT id FROM field_definitions WHERE content_type_id = ? AND field_key = ?'
  )
    .bind(typeId, body.field_key)
    .first()

  if (existing) {
    return c.json({ error: 'Field with this key already exists' }, 409)
  }

  const id = uuid()

  // Get next sort order
  const lastOrder = await c.env.DB.prepare(
    'SELECT MAX(sort_order) as max_order FROM field_definitions WHERE content_type_id = ?'
  )
    .bind(typeId)
    .first<{ max_order: number }>()

  const sortOrder = body.sort_order ?? (lastOrder?.max_order ?? -1) + 1

  await c.env.DB.prepare(
    `INSERT INTO field_definitions (id, content_type_id, field_key, field_type, label, description, required, default_value, options, validation, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      typeId,
      body.field_key,
      body.field_type,
      body.label,
      body.description || null,
      body.required ? 1 : 0,
      body.default_value || null,
      body.options || null,
      body.validation || null,
      sortOrder
    )
    .run()

  const created = await c.env.DB.prepare(
    'SELECT * FROM field_definitions WHERE id = ?'
  )
    .bind(id)
    .first()

  return c.json({ data: created }, 201)
})

// Update field
fields.put('/field-definitions/:id', async (c) => {
  const id = c.req.param('id')
  const body = await c.req.json<{
    label?: string
    description?: string
    required?: boolean
    default_value?: string
    options?: string
    validation?: string
    sort_order?: number
  }>()

  const existing = await c.env.DB.prepare(
    'SELECT id FROM field_definitions WHERE id = ?'
  )
    .bind(id)
    .first()

  if (!existing) {
    return c.json({ error: 'Field not found' }, 404)
  }

  await c.env.DB.prepare(
    `UPDATE field_definitions SET
       label = COALESCE(?, label),
       description = COALESCE(?, description),
       required = COALESCE(?, required),
       default_value = COALESCE(?, default_value),
       options = COALESCE(?, options),
       validation = COALESCE(?, validation),
       sort_order = COALESCE(?, sort_order)
     WHERE id = ?`
  )
    .bind(
      body.label,
      body.description,
      body.required !== undefined ? (body.required ? 1 : 0) : null,
      body.default_value,
      body.options,
      body.validation,
      body.sort_order,
      id
    )
    .run()

  const updated = await c.env.DB.prepare(
    'SELECT * FROM field_definitions WHERE id = ?'
  )
    .bind(id)
    .first()

  return c.json({ data: updated })
})

// Delete field
fields.delete('/field-definitions/:id', async (c) => {
  const id = c.req.param('id')

  const existing = await c.env.DB.prepare(
    'SELECT * FROM field_definitions WHERE id = ?'
  )
    .bind(id)
    .first()

  if (!existing) {
    return c.json({ error: 'Field not found' }, 404)
  }

  await c.env.DB.prepare('DELETE FROM field_definitions WHERE id = ?')
    .bind(id)
    .run()

  return c.json({ success: true })
})

export default fields
