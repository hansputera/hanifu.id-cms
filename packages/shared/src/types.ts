// Content Types
export interface ContentType {
  id: string
  name: string
  description: string | null
  icon: string | null
  slug_pattern: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface ContentTypeWithFields extends ContentType {
  fields: FieldDefinition[]
  entry_count: number
}

// Field Definitions
export type FieldType =
  | 'text'
  | 'textarea'
  | 'date'
  | 'boolean'
  | 'number'
  | 'image'
  | 'tags'
  | 'select'
  | 'json'
  | 'markdown'
  | 'slug'
  | 'repeater'

export interface FieldDefinition {
  id: string
  content_type_id: string
  field_key: string
  field_type: FieldType
  label: string
  description: string | null
  required: boolean
  default_value: string | null
  options: string | null
  validation: string | null
  sort_order: number
  created_at: string
}

export interface FieldOptions {
  select?: { label: string; value: string }[]
  repeater?: { fields: FieldDefinition[] }
  [key: string]: unknown
}

// Entries
export type EntryStatus = 'draft' | 'published' | 'archived'

export interface Entry {
  id: string
  content_type_id: string
  slug: string
  title: string
  status: EntryStatus
  locale: string
  author_id: string | null
  cover_image: string | null
  excerpt: string | null
  published_at: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface EntryWithData extends Entry {
  data: Record<string, unknown>
  tags?: Tag[]
  categories?: Category[]
  revision_count?: number
}

export interface EntryListItem {
  id: string
  title: string
  slug: string
  status: EntryStatus
  cover_image: string | null
  excerpt: string | null
  published_at: string | null
  updated_at: string
  content_type_id: string
  author_name: string | null
}

// Revisions
export interface Revision {
  id: string
  entry_id: string
  revision_number: number
  title: string
  slug: string
  data: string
  status: EntryStatus
  author_id: string | null
  note: string | null
  created_at: string
}

// Tags & Categories
export interface Tag {
  id: string
  name: string
  slug: string
  created_at: string
}

export interface Category {
  id: string
  name: string
  slug: string
  parent_id: string | null
  created_at: string
}

export interface TagWithCount extends Tag {
  count: number
}

export interface CategoryWithCount extends Category {
  count: number
}

// Media
export interface Media {
  id: string
  filename: string
  original_name: string
  mime_type: string
  size_bytes: number
  width: number | null
  height: number | null
  r2_key: string
  r2_url: string
  alt_text: string | null
  uploaded_by: string | null
  created_at: string
  deleted_at: string | null
}

// Users
export type UserRole = 'admin' | 'editor' | 'viewer'

export interface User {
  id: string
  email: string
  name: string | null
  avatar_url: string | null
  role: UserRole
  last_login_at: string | null
  created_at: string
}

// API Keys
export interface ApiKey {
  id: string
  name: string
  prefix: string
  permissions: string
  expires_at: string | null
  created_at: string
  last_used_at: string | null
}

// API Responses
export interface ApiResponse<T> {
  data: T
  success: boolean
  error?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  total_pages: number
}

// Auth
export interface AccessPayload {
  sub: string
  email: string
  name?: string
  avatar_url?: string
  iss?: string
  aud?: string
  iat?: number
  exp?: number
}
