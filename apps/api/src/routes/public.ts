import { Hono } from 'hono'
import type { CloudflareBindings } from '../types/env'
import { paginate, jsonParse } from '../lib/db'

const publicRoutes = new Hono<{ Bindings: CloudflareBindings }>()

// List published entries of a type
publicRoutes.get('/content/:type', async (c) => {
  try {
    const type = c.req.param('type')
    const page = parseInt(c.req.query('page') || '1')
    const limit = parseInt(c.req.query('limit') || '20')
    const tag = c.req.query('tag')
    const category = c.req.query('category')
    const { offset, limit: pageSize, page: currentPage } = paginate(page, limit)

    let where = "WHERE e.content_type_id = ? AND e.status = 'published' AND e.deleted_at IS NULL"
    const params: unknown[] = [type]

    if (tag) {
      where += ' AND EXISTS (SELECT 1 FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id = e.id AND t.slug = ?)'
      params.push(tag)
    }

    if (category) {
      where += ' AND EXISTS (SELECT 1 FROM entry_categories ec JOIN categories c ON c.id = ec.category_id WHERE ec.entry_id = e.id AND c.slug = ?)'
      params.push(category)
    }

    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as total FROM entries e ${where}`
    )
      .bind(...params)
      .first<{ total: number }>()

    const { results } = await c.env.DB.prepare(
      `SELECT e.id, e.slug, e.title, e.cover_image, e.excerpt, e.published_at, e.updated_at
       FROM entries e
       ${where}
       ORDER BY e.published_at DESC
       LIMIT ? OFFSET ?`
    )
      .bind(...params, pageSize, offset)
      .all()

    return c.json({
      entries: results,
      total: countResult?.total || 0,
      page: currentPage,
      limit: pageSize,
    })
  } catch (err) {
    console.error('Error fetching content:', err)
    return c.json({ error: 'Failed to fetch content' }, 500)
  }
})

// Get single published entry by slug
publicRoutes.get('/content/:type/:slug', async (c) => {
  try {
    const type = c.req.param('type')
    const slug = c.req.param('slug')

    const entry = await c.env.DB.prepare(
      `SELECT e.*, ed.data
       FROM entries e
       LEFT JOIN entry_data ed ON ed.entry_id = e.id
       WHERE e.content_type_id = ? AND e.slug = ? AND e.status = 'published' AND e.deleted_at IS NULL`
    )
      .bind(type, slug)
      .first<{ data: string } & Record<string, unknown>>()

    if (!entry) {
      return c.json({ error: 'Not found' }, 404)
    }

    // Get tags
    const { results: tags } = await c.env.DB.prepare(
      `SELECT t.name, t.slug FROM tags t
       JOIN entry_tags et ON et.tag_id = t.id
       WHERE et.entry_id = ?`
    )
      .bind(entry.id)
      .all()

    // Get categories
    const { results: categories } = await c.env.DB.prepare(
      `SELECT c.name, c.slug FROM categories c
       JOIN entry_categories ec ON ec.category_id = c.id
       WHERE ec.entry_id = ?`
    )
      .bind(entry.id)
      .all()

    return c.json({
      ...entry,
      data: jsonParse(entry.data, {}),
      tags,
      categories,
    })
  } catch (err) {
    console.error('Error fetching entry:', err)
    return c.json({ error: 'Failed to fetch entry' }, 500)
  }
})

// Get all tags with counts
publicRoutes.get('/tags', async (c) => {
  try {
    const type = c.req.query('type')

    let query = `
      SELECT t.id, t.name, t.slug, COUNT(et.entry_id) as count
      FROM tags t
      JOIN entry_tags et ON et.tag_id = t.id
      JOIN entries e ON e.id = et.entry_id
      WHERE e.status = 'published' AND e.deleted_at IS NULL`
    const params: unknown[] = []

    if (type) {
      query += ' AND e.content_type_id = ?'
      params.push(type)
    }

    query += ' GROUP BY t.id ORDER BY t.name ASC'

    const { results } = await c.env.DB.prepare(query)
      .bind(...params)
      .all()

    return c.json({ data: results })
  } catch (err) {
    console.error('Error fetching tags:', err)
    return c.json({ error: 'Failed to fetch tags' }, 500)
  }
})

// Get all categories with counts
publicRoutes.get('/categories', async (c) => {
  try {
    const type = c.req.query('type')

    let query = `
      SELECT c.id, c.name, c.slug, COUNT(ec.entry_id) as count
      FROM categories c
      JOIN entry_categories ec ON ec.category_id = c.id
      JOIN entries e ON e.id = ec.entry_id
      WHERE e.status = 'published' AND e.deleted_at IS NULL`
    const params: unknown[] = []

    if (type) {
      query += ' AND e.content_type_id = ?'
      params.push(type)
    }

    query += ' GROUP BY c.id ORDER BY c.name ASC'

    const { results } = await c.env.DB.prepare(query)
      .bind(...params)
      .all()

    return c.json({ data: results })
  } catch (err) {
    console.error('Error fetching categories:', err)
    return c.json({ error: 'Failed to fetch categories' }, 500)
  }
})

// Full-text search
publicRoutes.get('/search', async (c) => {
  try {
    const q = c.req.query('q')
    const limit = parseInt(c.req.query('limit') || '20')

    if (!q || q.length < 2) {
      return c.json({ error: 'Query must be at least 2 characters' }, 400)
    }

    // Use FTS5 for search
    const { results } = await c.env.DB.prepare(
      `SELECT e.id, e.slug, e.title, e.excerpt, e.cover_image, e.published_at,
              e.content_type_id,
              highlight(entries_fts, 0, '<mark>', '</mark>') as title_highlight,
              highlight(entries_fts, 1, '<mark>', '</mark>') as excerpt_highlight
       FROM entries_fts
       JOIN entries e ON e.rowid = entries_fts.rowid
       WHERE entries_fts MATCH ? AND e.status = 'published' AND e.deleted_at IS NULL
       ORDER BY rank
       LIMIT ?`
    )
      .bind(q, limit)
      .all()

    return c.json({ data: results })
  } catch (err) {
    console.error('Error searching:', err)
    return c.json({ error: 'Failed to search' }, 500)
  }
})

// Dashboard stats (protected via separate middleware in main index)
publicRoutes.get('/stats', async (c) => {
  try {
    // This endpoint is called from the admin and requires auth
    // It's placed here for convenience but auth is applied at the route level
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
  } catch (err) {
    console.error('Error fetching stats:', err)
    return c.json({ error: 'Failed to fetch stats' }, 500)
  }
})

export default publicRoutes
