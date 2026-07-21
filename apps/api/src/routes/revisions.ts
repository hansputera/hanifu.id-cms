import { Hono } from 'hono'
import type { CloudflareBindings } from '../types/env'
import { authMiddleware } from '../middleware/auth'
import { uuid, jsonParse } from '../lib/db'

const revisions = new Hono<{ Bindings: CloudflareBindings }>()

revisions.use('*', authMiddleware)

// List revisions for an entry
revisions.get('/entries/:entryId/revisions', async (c) => {
  const entryId = c.req.param('entryId')

  const { results } = await c.env.DB.prepare(
    `SELECT r.*, u.name as author_name
     FROM revisions r
     LEFT JOIN users u ON u.id = r.author_id
     WHERE r.entry_id = ?
     ORDER BY r.revision_number DESC`
  )
    .bind(entryId)
    .all()

  return c.json({ data: results })
})

// Get specific revision
revisions.get('/revisions/:id', async (c) => {
  const id = c.req.param('id')

  const revision = await c.env.DB.prepare(
    `SELECT r.*, u.name as author_name
     FROM revisions r
     LEFT JOIN users u ON u.id = r.author_id
     WHERE r.id = ?`
  )
    .bind(id)
    .first()

  if (!revision) {
    return c.json({ error: 'Revision not found' }, 404)
  }

  return c.json({ data: revision })
})

// Restore revision
revisions.post('/entries/:entryId/revisions/restore/:revId', async (c) => {
  const entryId = c.req.param('entryId')
  const revId = c.req.param('revId')

  const revision = await c.env.DB.prepare(
    'SELECT * FROM revisions WHERE id = ? AND entry_id = ?'
  )
    .bind(revId, entryId)
    .first<{ id: string; title: string; slug: string; data: string; status: string }>()

  if (!revision) {
    return c.json({ error: 'Revision not found' }, 404)
  }

  const data = jsonParse(revision.data, {})

  // Update entry with revision data
  await c.env.DB.prepare(
    `UPDATE entries SET
       title = ?, slug = ?, status = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(revision.title, revision.slug, revision.status, entryId)
    .run()

  // Update entry data
  await c.env.DB.prepare(
    "UPDATE entry_data SET data = ?, updated_at = datetime('now') WHERE entry_id = ?"
  )
    .bind(JSON.stringify(data), entryId)
    .run()

  // Create new revision for the restore
  const lastRev = await c.env.DB.prepare(
    'SELECT MAX(revision_number) as max_rev FROM revisions WHERE entry_id = ?'
  )
    .bind(entryId)
    .first<{ max_rev: number }>()

  const user = c.get('user' as any)

  await c.env.DB.prepare(
    `INSERT INTO revisions (id, entry_id, revision_number, title, slug, data, status, author_id, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      uuid(),
      entryId,
      (lastRev?.max_rev || 0) + 1,
      revision.title,
      revision.slug,
      revision.data,
      revision.status,
      user?.id || null,
      `Restored from revision #${revision.title}`
    )
    .run()

  return c.json({ success: true })
})

export default revisions
