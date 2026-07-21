/**
 * Migration script: Markdown → D1 CMS
 *
 * Usage:
 *   npx tsx scripts/migrate-content.ts --env=local
 *   npx tsx scripts/migrate-content.ts --env=production
 *
 * Reads Markdown files from the hanifu.id repo's src/content/posts/
 * and inserts them into the CMS D1 database.
 */

import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'

// Simple gray-matter replacement (no dependency needed)
function parseFrontmatter(content: string) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!match) return { data: {}, content }

  const frontmatterStr = match[1]
  const body = match[2]

  const data: Record<string, unknown> = {}
  for (const line of frontmatterStr.split('\n')) {
    const colonIndex = line.indexOf(':')
    if (colonIndex === -1) continue

    const key = line.substring(0, colonIndex).trim()
    let value: unknown = line.substring(colonIndex + 1).trim()

    // Remove quotes
    if (typeof value === 'string') {
      value = value.replace(/^["']|["']$/g, '')
    }

    // Parse arrays: [tag1, tag2]
    if (typeof value === 'string' && value.startsWith('[') && value.endsWith(']')) {
      value = value
        .slice(1, -1)
        .split(',')
        .map((v) => v.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean)
    }

    // Parse booleans
    if (value === 'true') value = true
    if (value === 'false') value = false

    // Parse dates
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      value = value // Keep as ISO string
    }

    data[key] = value
  }

  return { data, content: body }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 200)
}

function uuid(): string {
  return crypto.randomUUID()
}

interface MigrationEntry {
  id: string
  content_type_id: string
  slug: string
  title: string
  status: string
  cover_image: string | null
  excerpt: string | null
  published_at: string | null
  data: Record<string, unknown>
  tags: string[]
  category: string | null
  markdown_body: string
}

async function main() {
  const env = process.argv.find((a) => a.startsWith('--env='))?.split('=')[1] || 'local'

  // Path to the hanifu.id repo's content
  const CONTENT_DIR = process.env.CONTENT_DIR || '../hanifu.id/src/content/posts'

  console.log(`\nMigration starting...`)
  console.log(`Environment: ${env}`)
  console.log(`Content directory: ${CONTENT_DIR}\n`)

  const entries: MigrationEntry[] = []

  // Read all markdown files
  const files = readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.md'))
  console.log(`Found ${files.length} markdown files\n`)

  for (const file of files) {
    const raw = readFileSync(join(CONTENT_DIR, file), 'utf-8')
    const { data, content } = parseFrontmatter(raw)

    const id = uuid()
    const slug = file.replace(/^\d+-/, '').replace(/\.md$/, '')

    entries.push({
      id,
      content_type_id: 'post',
      slug,
      title: (data.title as string) || slug,
      status: data.draft ? 'draft' : 'published',
      cover_image: (data.image as string) || null,
      excerpt: (data.description as string) || null,
      published_at: (data.published as string) || null,
      data: {
        description: data.description || '',
        tags: data.tags || [],
        category: data.category || '',
        lang: data.lang || '',
        updated: data.updated || null,
        markdown_body: content,
      },
      tags: (data.tags as string[]) || [],
      category: (data.category as string) || null,
      markdown_body: content,
    })
  }

  // Generate SQL
  const sql: string[] = []

  sql.push('-- Migration: Markdown content to D1')
  sql.push(`-- Generated: ${new Date().toISOString()}`)
  sql.push(`-- Entries: ${entries.length}\n`)

  for (const entry of entries) {
    const escapedData = JSON.stringify(entry.data).replace(/'/g, "''")
    const escapedBody = entry.markdown_body.replace(/'/g, "''")

    sql.push(`-- Entry: ${entry.title}`)
    sql.push(`INSERT INTO entries (id, content_type_id, slug, title, status, cover_image, excerpt, published_at)`)
    sql.push(`VALUES ('${entry.id}', '${entry.content_type_id}', '${entry.slug}', '${entry.title.replace(/'/g, "''")}', '${entry.status}', ${entry.cover_image ? `'${entry.cover_image}'` : 'NULL'}, ${entry.excerpt ? `'${entry.excerpt.replace(/'/g, "''")}'` : 'NULL'}, ${entry.published_at ? `'${entry.published_at}'` : 'NULL'});`)

    sql.push(`INSERT INTO entry_data (entry_id, data)`)
    sql.push(`VALUES ('${entry.id}', '${escapedData}');`)

    // Create initial revision
    sql.push(`INSERT INTO revisions (id, entry_id, revision_number, title, slug, data, status)`)
    sql.push(`VALUES ('${uuid()}', '${entry.id}', 1, '${entry.title.replace(/'/g, "''")}', '${entry.slug}', '${escapedData}', '${entry.status}');`)

    // Handle tags
    for (const tagName of entry.tags) {
      const tagId = uuid()
      const tagSlug = slugify(tagName)
      sql.push(`INSERT OR IGNORE INTO tags (id, name, slug) VALUES ('${tagId}', '${tagName.replace(/'/g, "''")}', '${tagSlug}');`)
      sql.push(`INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES ('${entry.id}', (SELECT id FROM tags WHERE slug = '${tagSlug}'));`)
    }

    // Handle category
    if (entry.category) {
      const catId = uuid()
      const catSlug = slugify(entry.category)
      sql.push(`INSERT OR IGNORE INTO categories (id, name, slug) VALUES ('${catId}', '${entry.category.replace(/'/g, "''")}', '${catSlug}');`)
      sql.push(`INSERT OR IGNORE INTO entry_categories (entry_id, category_id) VALUES ('${entry.id}', (SELECT id FROM categories WHERE slug = '${catSlug}'));`)
    }

    sql.push('')
  }

  // Write SQL file
  const outputPath = join(__dirname, '../apps/api/migrations/0002_migrate_content.sql')
  const { writeFileSync, mkdirSync } = await import('fs')
  const { dirname } = await import('path')

  mkdirSync(dirname(outputPath), { recursive: true })
  writeFileSync(outputPath, sql.join('\n'))

  console.log(`Migration SQL written to: ${outputPath}`)
  console.log(`\nTo apply:`)
  console.log(`  cd apps/api`)
  console.log(`  wrangler d1 migrations apply hanifu-cms --local`)
  console.log(`  # or for production:`)
  console.log(`  wrangler d1 migrations apply hanifu-cms`)
}

main().catch(console.error)
