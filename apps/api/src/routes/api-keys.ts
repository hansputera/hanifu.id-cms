import { Hono } from 'hono'
import type { CloudflareBindings } from '../types/env'
import { authMiddleware, requireRole } from '../middleware/auth'
import { uuid, hashKey } from '../lib/db'

const apiKeys = new Hono<{ Bindings: CloudflareBindings }>()

apiKeys.use('*', authMiddleware)
apiKeys.use('*', requireRole('admin'))

// List API keys
apiKeys.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, name, prefix, permissions, expires_at, created_at, last_used_at FROM api_keys ORDER BY created_at DESC'
  ).all()

  return c.json({ data: results })
})

// Create API key
apiKeys.post('/', async (c) => {
  const body = await c.req.json<{
    name: string
    permissions?: string[]
    expires_at?: string
  }>()

  if (!body.name) {
    return c.json({ error: 'Name is required' }, 400)
  }

  // Generate key
  const rawKey = `cms_${crypto.randomUUID().replace(/-/g, '')}`
  const prefix = rawKey.substring(0, 12)
  const keyHash = await hashKey(rawKey)

  const id = uuid()

  await c.env.DB.prepare(
    `INSERT INTO api_keys (id, name, key_hash, prefix, permissions, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      body.name,
      keyHash,
      prefix,
      JSON.stringify(body.permissions || ['read']),
      body.expires_at || null
    )
    .run()

  // Return the raw key ONCE — it won't be shown again
  return c.json({
    data: {
      id,
      name: body.name,
      key: rawKey,
      prefix,
      permissions: body.permissions || ['read'],
      expires_at: body.expires_at || null,
    },
    message: 'Save this API key securely. It will not be shown again.',
  }, 201)
})

// Delete API key
apiKeys.delete('/:id', async (c) => {
  const id = c.req.param('id')

  const existing = await c.env.DB.prepare(
    'SELECT id FROM api_keys WHERE id = ?'
  )
    .bind(id)
    .first()

  if (!existing) {
    return c.json({ error: 'API key not found' }, 404)
  }

  await c.env.DB.prepare('DELETE FROM api_keys WHERE id = ?')
    .bind(id)
    .run()

  return c.json({ success: true })
})

export default apiKeys
