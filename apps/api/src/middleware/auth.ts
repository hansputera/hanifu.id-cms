import { createMiddleware } from 'hono/factory'
import { cloudflareAccess, type CloudflareAccessVariables } from '@hono/cloudflare-access'
import type { CloudflareBindings } from '../types/env'
import type { User } from '@repo/shared'

type Variables = CloudflareAccessVariables & {
  user: User
}

// Middleware: verify Cloudflare Access JWT
export const authMiddleware = createMiddleware<{
  Bindings: CloudflareBindings
  Variables: Variables
}>(async (c, next) => {
  const teamDomain = c.env.CF_ACCESS_TEAM_DOMAIN
  const aud = c.env.CF_ACCESS_AUD

  if (!teamDomain) {
    return c.json({ error: 'CF_ACCESS_TEAM_DOMAIN not configured' }, 500)
  }

  try {
    // Use @hono/cloudflare-access to verify JWT
    const accessMiddleware = cloudflareAccess(teamDomain, aud || undefined)
    await accessMiddleware(c, async () => {
      // After verification, extract user from JWT and upsert into D1
      const payload = c.get('accessPayload' as any)
      if (payload) {
        const userId = payload.sub || ''
        const email = payload.email || ''
        const name = payload.name || ''
        const avatarUrl = payload.avatar_url || ''

        // Upsert user
        await c.env.DB.prepare(
          `INSERT INTO users (id, email, name, avatar_url, last_login_at)
           VALUES (?, ?, ?, ?, datetime('now'))
           ON CONFLICT(id) DO UPDATE SET
             email = excluded.email,
             name = excluded.name,
             avatar_url = excluded.avatar_url,
             last_login_at = datetime('now')`
        )
          .bind(userId, email, name, avatarUrl)
          .run()

        // Fetch full user record
        const user = await c.env.DB.prepare(
          'SELECT * FROM users WHERE id = ?'
        )
          .bind(userId)
          .first<User>()

        if (user) {
          c.set('user' as any, user)
        }
      }
      await next()
    })
  } catch (err) {
    console.error('Auth middleware error:', err)
    return c.json({ error: 'Authentication failed' }, 401)
  }
})

// Middleware: require specific roles
export function requireRole(...roles: string[]) {
  return createMiddleware<{
    Bindings: CloudflareBindings
    Variables: Variables
  }>(async (c, next) => {
    const user = c.get('user' as any)
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401)
    }
    if (!roles.includes(user.role)) {
      return c.json({ error: 'Forbidden' }, 403)
    }
    await next()
  })
}

// Middleware: optional auth (for routes that work with or without)
export const optionalAuth = createMiddleware<{
  Bindings: CloudflareBindings
  Variables: Variables
}>(async (c, next) => {
  try {
    const teamDomain = c.env.CF_ACCESS_TEAM_DOMAIN
    if (!teamDomain) {
      await next()
      return
    }

    const accessMiddleware = cloudflareAccess(teamDomain, c.env.CF_ACCESS_AUD || undefined)
    await accessMiddleware(c, async () => {
      const payload = c.get('accessPayload' as any)
      if (payload) {
        const user = await c.env.DB.prepare(
          'SELECT * FROM users WHERE id = ?'
        )
          .bind(payload.sub)
          .first<User>()
        if (user) {
          c.set('user' as any, user)
        }
      }
      await next()
    })
  } catch {
    // Continue without auth
    await next()
  }
})
