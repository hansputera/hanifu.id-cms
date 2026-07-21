import { Hono } from 'hono'
import type { CloudflareBindings } from '../types/env'
import { authMiddleware, requireRole } from '../middleware/auth'
import type { UserRole } from '@repo/shared'

const users = new Hono<{ Bindings: CloudflareBindings }>()

users.use('*', authMiddleware)
users.use('*', requireRole('admin'))

// List users
users.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM users ORDER BY created_at DESC'
  ).all()

  return c.json({ data: results })
})

// Update user role
users.put('/:id/role', async (c) => {
  const id = c.req.param('id')
  const body = await c.req.json<{ role: UserRole }>()

  if (!['admin', 'editor', 'viewer'].includes(body.role)) {
    return c.json({ error: 'Invalid role' }, 400)
  }

  // Don't let admin demote themselves
  const currentUser = c.get('user' as any)
  if (currentUser?.id === id) {
    return c.json({ error: 'Cannot change your own role' }, 400)
  }

  const existing = await c.env.DB.prepare(
    'SELECT id FROM users WHERE id = ?'
  )
    .bind(id)
    .first()

  if (!existing) {
    return c.json({ error: 'User not found' }, 404)
  }

  await c.env.DB.prepare('UPDATE users SET role = ? WHERE id = ?')
    .bind(body.role, id)
    .run()

  const updated = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
    .bind(id)
    .first()

  return c.json({ data: updated })
})

export default users
