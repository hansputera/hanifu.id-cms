// Helper: generate UUID v4
export function uuid(): string {
  return crypto.randomUUID()
}

// Helper: create slug from title
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 200)
}

// Helper: paginate
export function paginate(page: number, limit: number) {
  const p = Math.max(1, page)
  const l = Math.min(100, Math.max(1, limit))
  return { offset: (p - 1) * l, limit: l, page: p }
}

// Helper: JSON parse with fallback
export function jsonParse<T>(str: string | null, fallback: T): T {
  if (!str) return fallback
  try {
    return JSON.parse(str) as T
  } catch {
    return fallback
  }
}

// Helper: hash API key (SHA-256)
export async function hashKey(key: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(key)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
