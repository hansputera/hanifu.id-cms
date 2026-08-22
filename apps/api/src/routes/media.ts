import { Hono } from 'hono'
import type { CloudflareBindings } from '../types/env'
import { authMiddleware } from '../middleware/auth'
import { uuid } from '../lib/db'
import { s3Put } from '../lib/s3'
import type { Media } from '@repo/shared'

const media = new Hono<{ Bindings: CloudflareBindings }>()

media.use('*', authMiddleware)

// List media
media.get('/', async (c) => {
  const page = parseInt(c.req.query('page') || '1')
  const limit = parseInt(c.req.query('limit') || '30')
  const offset = (Math.max(1, page) - 1) * limit

  const total = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM media WHERE deleted_at IS NULL'
  ).first<{ count: number }>()

  const { results } = await c.env.DB.prepare(
    `SELECT * FROM media WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT ? OFFSET ?`
  )
    .bind(limit, offset)
    .all()

  return c.json({
    data: results,
    total: total?.count || 0,
    page,
    limit,
    total_pages: Math.ceil((total?.count || 0) / limit),
  })
})

// Upload media
media.post('/upload', async (c) => {
  const user = c.get('user' as any)
  const formData = await c.req.formData()
  const file = formData.get('file') as File | null
  const altText = formData.get('alt_text') as string | null

  if (!file) {
    return c.json({ error: 'No file provided' }, 400)
  }

  // Validate file type
  const allowedTypes = [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
    'image/avif',
    'application/pdf',
    'video/mp4', 'video/webm',
  ]
  if (!allowedTypes.includes(file.type)) {
    return c.json({ error: 'File type not allowed' }, 400)
  }

  // Validate file size (10MB max)
  if (file.size > 10 * 1024 * 1024) {
    return c.json({ error: 'File too large (max 10MB)' }, 400)
  }

  const id = uuid()
  const ext = file.name.split('.').pop() || 'bin'
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')

  // Read file as array buffer
  const arrayBuffer = await file.arrayBuffer()
  let uploadBuffer = new Uint8Array(arrayBuffer)
  let processedMime = file.type
  let width: number | null = null
  let height: number | null = null

  // For images, try to process with Sharp (if available)
  // Note: Sharp processing is handled at the Workers runtime level with nodejs_compat
  // The actual processing happens via a separate worker or middleware
  // For now, we upload the original file
  if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') {
    try {
      // Try to use Sharp if available in the runtime
      // This requires the sharp package to be bundled with the worker
      const sharpModule = await import('sharp' as string).catch(() => null)
      if (sharpModule) {
        const sharp = sharpModule.default
        const inputBuffer = new globalThis.Uint8Array(arrayBuffer)
        const metadata = await sharp(inputBuffer).metadata()
        width = metadata.width || null
        height = metadata.height || null

        const processed = await sharp(inputBuffer)
          .resize({ width: 2048, withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer()

        uploadBuffer = new Uint8Array(processed as ArrayBuffer)
        processedMime = 'image/webp'
      }
    } catch {
      // If Sharp fails, upload original
      console.warn('Sharp processing failed, uploading original')
    }
  }

  const fileExt = processedMime === 'image/webp' ? 'webp' : ext
  const r2Key = `media/${year}/${month}/${id}.${fileExt}`

  // Upload to R2 via S3 API
  await s3Put(
    {
      endpoint: c.env.R2_S3_ENDPOINT,
      accessKeyId: c.env.R2_S3_ACCESS_KEY_ID,
      secretAccessKey: c.env.R2_S3_SECRET_ACCESS_KEY,
      bucket: c.env.R2_BUCKET,
    },
    r2Key,
    uploadBuffer,
    processedMime
  )

  // Get public URL
  const r2Url = `${c.env.R2_PUBLIC_URL}/${r2Key}`

  // Store metadata
  await c.env.DB.prepare(
    `INSERT INTO media (id, filename, original_name, mime_type, size_bytes, width, height, r2_key, r2_url, alt_text, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      `${id}.${fileExt}`,
      file.name,
      processedMime,
      uploadBuffer.length,
      width,
      height,
      r2Key,
      r2Url,
      altText,
      user?.id || null
    )
    .run()

  const created = await c.env.DB.prepare(
    'SELECT * FROM media WHERE id = ?'
  )
    .bind(id)
    .first()

  return c.json({ data: created }, 201)
})

// Delete media (soft)
media.delete('/:id', async (c) => {
  const id = c.req.param('id')

  const existing = await c.env.DB.prepare(
    'SELECT * FROM media WHERE id = ? AND deleted_at IS NULL'
  )
    .bind(id)
    .first<Media>()

  if (!existing) {
    return c.json({ error: 'Media not found' }, 404)
  }

  // Soft delete in DB
  await c.env.DB.prepare(
    "UPDATE media SET deleted_at = datetime('now') WHERE id = ?"
  )
    .bind(id)
    .run()

  // Optionally delete from R2 (keep for 30 days via lifecycle rule instead)
  // await c.env.BUCKET.delete(existing.r2_key)

  return c.json({ success: true })
})

export default media
