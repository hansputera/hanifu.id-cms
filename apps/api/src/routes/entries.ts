import { Hono } from 'hono'
import type { CloudflareBindings } from '../types/env'
import { authMiddleware } from '../middleware/auth'
import { uuid, slugify, paginate, jsonParse } from '../lib/db'
import type { Entry, EntryListItem, EntryStatus } from '@repo/shared'

const entries = new Hono<{ Bindings: CloudflareBindings }>()

// All routes require auth
entries.use('*', authMiddleware)

// List entries (with filters)
entries.get('/', async (c) => {
  const type = c.req.query('type')
  const status = c.req.query('status') as EntryStatus | 'all' | undefined
  const page = parseInt(c.req.query('page') || '1')
  const limit = parseInt(c.req.query('limit') || '20')
  const search = c.req.query('search')
  const { offset, limit: pageSize, page: currentPage } = paginate(page, limit)

  let where = 'WHERE e.deleted_at IS NULL'
  const params: unknown[] = []

  if (type) {
    where += ' AND e.content_type_id = ?'
    params.push(type)
  }

  if (status && status !== 'all') {
    where += ' AND e.status = ?'
    params.push(status)
  }

  if (search) {
    where += ' AND (e.title LIKE ? OR e.slug LIKE ?)'
    params.push(`%${search}%`, `%${search}%`)
  }

  // Get total count
  const countResult = await c.env.DB.prepare(
    `SELECT COUNT(*) as total FROM entries e ${where}`
  )
    .bind(...params)
    .first<{ total: number }>()

  const total = countResult?.total || 0

  // Get entries
  const { results } = await c.env.DB.prepare(
    `SELECT e.id, e.title, e.slug, e.status, e.cover_image, e.excerpt,
            e.published_at, e.updated_at, e.content_type_id,
            u.name as author_name
     FROM entries e
     LEFT JOIN users u ON u.id = e.author_id
     ${where}
     ORDER BY e.updated_at DESC
     LIMIT ? OFFSET ?`
  )
    .bind(...params, pageSize, offset)
    .all<EntryListItem>()

  return c.json({
    data: results,
    total,
    page: currentPage,
    limit: pageSize,
    total_pages: Math.ceil(total / pageSize),
  })
})

// Get single entry
entries.get('/:id', async (c) => {
  const id = c.req.param('id')

  const entry = await c.env.DB.prepare(
    `SELECT e.*, ed.data
     FROM entries e
     LEFT JOIN entry_data ed ON ed.entry_id = e.id
     WHERE e.id = ? AND e.deleted_at IS NULL`
  )
    .bind(id)
    .first<Entry & { data: string }>()

  if (!entry) {
    return c.json({ error: 'Entry not found' }, 404)
  }

  // Get tags
  const { results: tags } = await c.env.DB.prepare(
    `SELECT t.* FROM tags t
     JOIN entry_tags et ON et.tag_id = t.id
     WHERE et.entry_id = ?`
  )
    .bind(id)
    .all()

  // Get categories
  const { results: categories } = await c.env.DB.prepare(
    `SELECT c.* FROM categories c
     JOIN entry_categories ec ON ec.category_id = c.id
     WHERE ec.entry_id = ?`
  )
    .bind(id)
    .all()

  // Get revision count
  const revCount = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM revisions WHERE entry_id = ?'
  )
    .bind(id)
    .first<{ count: number }>()

  // Get author
  const author = entry.author_id
    ? await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
        .bind(entry.author_id)
        .first()
    : null

  return c.json({
    data: {
      ...entry,
      data: jsonParse(entry.data, {}),
      tags,
      categories,
      revision_count: revCount?.count || 0,
      author,
    },
  })
})

// Create entry
entries.post('/', async (c) => {
  const user = c.get('user' as any)
  const body = await c.req.json<{
    content_type_id: string
    title: string
    slug?: string
    status?: EntryStatus
    cover_image?: string
    excerpt?: string
    published_at?: string
    data?: Record<string, unknown>
    tags?: string[]
    categories?: string[]
  }>()

  if (!body.content_type_id || !body.title) {
    return c.json({ error: 'content_type_id and title are required' }, 400)
  }

  // Verify content type exists
  const contentType = await c.env.DB.prepare(
    'SELECT id FROM content_types WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(body.content_type_id)
    .first()

  if (!contentType) {
    return c.json({ error: 'Content type not found' }, 404)
  }

  const id = uuid()
  const slug = body.slug || slugify(body.title)

  // Check slug uniqueness within content type
  const existing = await c.env.DB.prepare(
    'SELECT id FROM entries WHERE content_type_id = ? AND slug = ? AND deleted_at IS NULL'
  )
    .bind(body.content_type_id, slug)
    .first()

  if (existing) {
    return c.json({ error: 'An entry with this slug already exists' }, 409)
  }

  // Insert entry
  await c.env.DB.prepare(
    `INSERT INTO entries (id, content_type_id, slug, title, status, author_id, cover_image, excerpt, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      body.content_type_id,
      slug,
      body.title,
      body.status || 'draft',
      user?.id || null,
      body.cover_image || null,
      body.excerpt || null,
      body.published_at || null
    )
    .run()

  // Insert entry data
  await c.env.DB.prepare(
    'INSERT INTO entry_data (entry_id, data) VALUES (?, ?)'
  )
    .bind(id, JSON.stringify(body.data || {}))
    .run()

  // Create initial revision
  await c.env.DB.prepare(
    `INSERT INTO revisions (id, entry_id, revision_number, title, slug, data, status, author_id)
     VALUES (?, ?, 1, ?, ?, ?, ?, ?)`
  )
    .bind(
      uuid(),
      id,
      body.title,
      slug,
      JSON.stringify(body.data || {}),
      body.status || 'draft',
      user?.id || null
    )
    .run()

  // Handle tags
  if (body.tags && body.tags.length > 0) {
    for (const tagName of body.tags) {
      const tagId = uuid()
      const tagSlug = slugify(tagName)
      await c.env.DB.prepare(
        'INSERT OR IGNORE INTO tags (id, name, slug) VALUES (?, ?, ?)'
      )
        .bind(tagId, tagName, tagSlug)
        .run()
      const tag = await c.env.DB.prepare('SELECT id FROM tags WHERE slug = ?')
        .bind(tagSlug)
        .first<{ id: string }>()
      if (tag) {
        await c.env.DB.prepare(
          'INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)'
        )
          .bind(id, tag.id)
          .run()
      }
    }
  }

  // Handle categories
  if (body.categories && body.categories.length > 0) {
    for (const catName of body.categories) {
      const catId = uuid()
      const catSlug = slugify(catName)
      await c.env.DB.prepare(
        'INSERT OR IGNORE INTO categories (id, name, slug) VALUES (?, ?, ?)'
      )
        .bind(catId, catName, catSlug)
        .run()
      const cat = await c.env.DB.prepare('SELECT id FROM categories WHERE slug = ?')
        .bind(catSlug)
        .first<{ id: string }>()
      if (cat) {
        await c.env.DB.prepare(
          'INSERT OR IGNORE INTO entry_categories (entry_id, category_id) VALUES (?, ?)'
        )
          .bind(id, cat.id)
          .run()
      }
    }
  }

  // Fetch and return created entry
  const created = await c.env.DB.prepare(
    `SELECT e.*, ed.data FROM entries e
     LEFT JOIN entry_data ed ON ed.entry_id = e.id
     WHERE e.id = ?`
  )
    .bind(id)
    .first<Entry & { data: string }>()

  return c.json({ data: { ...created, data: jsonParse(created?.data || '{}', {}) } }, 201)
})

// Update entry
entries.put('/:id', async (c) => {
  const user = c.get('user' as any)
  const id = c.req.param('id')
  const body = await c.req.json<{
    title?: string
    slug?: string
    status?: EntryStatus
    cover_image?: string
    excerpt?: string
    published_at?: string
    data?: Record<string, unknown>
    tags?: string[]
    categories?: string[]
    revision_note?: string
  }>()

  // Check entry exists
  const existing = await c.env.DB.prepare(
    'SELECT * FROM entries WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first<Entry>()

  if (!existing) {
    return c.json({ error: 'Entry not found' }, 404)
  }

  // Check slug uniqueness if changing
  if (body.slug && body.slug !== existing.slug) {
    const slugConflict = await c.env.DB.prepare(
      'SELECT id FROM entries WHERE content_type_id = ? AND slug = ? AND id != ? AND deleted_at IS NULL'
    )
      .bind(existing.content_type_id, body.slug, id)
      .first()
    if (slugConflict) {
      return c.json({ error: 'Slug already in use' }, 409)
    }
  }

  const newSlug = body.slug || existing.slug
  const newTitle = body.title || existing.title

  // Update entry
  await c.env.DB.prepare(
    `UPDATE entries SET
       title = ?, slug = ?, status = ?, cover_image = ?,
       excerpt = ?, published_at = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      newTitle,
      newSlug,
      body.status || existing.status,
      body.cover_image !== undefined ? body.cover_image : existing.cover_image,
      body.excerpt !== undefined ? body.excerpt : existing.excerpt,
      body.published_at !== undefined ? body.published_at : existing.published_at,
      id
    )
    .run()

  // Update entry data if provided
  if (body.data !== undefined) {
    await c.env.DB.prepare(
      "UPDATE entry_data SET data = ?, updated_at = datetime('now') WHERE entry_id = ?"
    )
      .bind(JSON.stringify(body.data), id)
      .run()
  }

  // Get current revision number
  const lastRev = await c.env.DB.prepare(
    'SELECT MAX(revision_number) as max_rev FROM revisions WHERE entry_id = ?'
  )
    .bind(id)
    .first<{ max_rev: number }>()

  const nextRev = (lastRev?.max_rev || 0) + 1

  // Create revision
  await c.env.DB.prepare(
    `INSERT INTO revisions (id, entry_id, revision_number, title, slug, data, status, author_id, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      uuid(),
      id,
      nextRev,
      newTitle,
      newSlug,
      JSON.stringify(body.data || {}),
      body.status || existing.status,
      user?.id || null,
      body.revision_note || null
    )
    .run()

  // Handle tags
  if (body.tags !== undefined) {
    await c.env.DB.prepare('DELETE FROM entry_tags WHERE entry_id = ?').bind(id).run()
    for (const tagName of body.tags) {
      const tagSlug = slugify(tagName)
      await c.env.DB.prepare(
        'INSERT OR IGNORE INTO tags (id, name, slug) VALUES (?, ?, ?)'
      )
        .bind(uuid(), tagName, tagSlug)
        .run()
      const tag = await c.env.DB.prepare('SELECT id FROM tags WHERE slug = ?')
        .bind(tagSlug)
        .first<{ id: string }>()
      if (tag) {
        await c.env.DB.prepare(
          'INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)'
        )
          .bind(id, tag.id)
          .run()
      }
    }
  }

  // Handle categories
  if (body.categories !== undefined) {
    await c.env.DB.prepare('DELETE FROM entry_categories WHERE entry_id = ?').bind(id).run()
    for (const catName of body.categories) {
      const catSlug = slugify(catName)
      await c.env.DB.prepare(
        'INSERT OR IGNORE INTO categories (id, name, slug) VALUES (?, ?, ?)'
      )
        .bind(uuid(), catName, catSlug)
        .run()
      const cat = await c.env.DB.prepare('SELECT id FROM categories WHERE slug = ?')
        .bind(catSlug)
        .first<{ id: string }>()
      if (cat) {
        await c.env.DB.prepare(
          'INSERT OR IGNORE INTO entry_categories (entry_id, category_id) VALUES (?, ?)'
        )
          .bind(id, cat.id)
          .run()
      }
    }
  }

  // Fetch updated entry
  const updated = await c.env.DB.prepare(
    `SELECT e.*, ed.data FROM entries e
     LEFT JOIN entry_data ed ON ed.entry_id = e.id
     WHERE e.id = ?`
  )
    .bind(id)
    .first<Entry & { data: string }>()

  return c.json({
    data: { ...updated, data: jsonParse(updated?.data || '{}', {}) },
  })
})

// Delete entry (soft)
entries.delete('/:id', async (c) => {
  const id = c.req.param('id')

  const existing = await c.env.DB.prepare(
    'SELECT id FROM entries WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first()

  if (!existing) {
    return c.json({ error: 'Entry not found' }, 404)
  }

  await c.env.DB.prepare(
    "UPDATE entries SET deleted_at = datetime('now') WHERE id = ?"
  )
    .bind(id)
    .run()

  return c.json({ success: true })
})

// Publish entry
entries.post('/:id/publish', async (c) => {
  const id = c.req.param('id')

  const existing = await c.env.DB.prepare(
    'SELECT * FROM entries WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first<Entry>()

  if (!existing) {
    return c.json({ error: 'Entry not found' }, 404)
  }

  if (existing.status === 'published') {
    return c.json({ error: 'Entry is already published' }, 400)
  }

  await c.env.DB.prepare(
    `UPDATE entries SET status = 'published', published_at = COALESCE(published_at, datetime('now')), updated_at = datetime('now') WHERE id = ?`
  )
    .bind(id)
    .run()

  return c.json({ success: true })
})

// Unpublish entry
entries.post('/:id/unpublish', async (c) => {
  const id = c.req.param('id')

  const existing = await c.env.DB.prepare(
    'SELECT * FROM entries WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first<Entry>()

  if (!existing) {
    return c.json({ error: 'Entry not found' }, 404)
  }

  if (existing.status === 'draft') {
    return c.json({ error: 'Entry is already a draft' }, 400)
  }

  await c.env.DB.prepare(
    "UPDATE entries SET status = 'draft', updated_at = datetime('now') WHERE id = ?"
  )
    .bind(id)
    .run()

  return c.json({ success: true })
})

export default entries
