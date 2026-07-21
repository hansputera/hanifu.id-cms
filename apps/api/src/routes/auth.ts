import { Hono } from 'hono'
import type { CloudflareBindings } from '../types/env'
import { authMiddleware } from '../middleware/auth'

const auth = new Hono<{ Bindings: CloudflareBindings }>()

// Verify endpoint — called after CF Access authentication
auth.post('/verify', authMiddleware, async (c) => {
  const user = c.get('user' as any)
  if (!user) {
    return c.json({ error: 'Authentication failed' }, 401)
  }
  return c.json({ data: user })
})

// Get current user
auth.get('/me', authMiddleware, async (c) => {
  const user = c.get('user' as any)
  if (!user) {
    return c.json({ error: 'Not authenticated' }, 401)
  }
  return c.json({ data: user })
})

export default auth
