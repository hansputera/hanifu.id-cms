import type {
  Entry,
  EntryWithData,
  ContentTypeWithFields,
  Tag,
  Category,
  User,
  EntryStatus,
} from './types'

// Public API responses (what Astro frontend consumes)
export interface PublicListResponse<T> {
  entries: T[]
  total: number
  page: number
  limit: number
}

// Query params for public endpoints
export interface PublicContentQuery {
  page?: number
  limit?: number
  tag?: string
  category?: string
}

// Admin query params
export interface AdminEntryQuery {
  type?: string
  status?: EntryStatus | 'all'
  page?: number
  limit?: number
  search?: string
}

// Entry with all relations for full detail view
export interface EntryDetail extends EntryWithData {
  tags: Tag[]
  categories: Category[]
  revision_count: number
  author: User | null
}

// Content type with full field definitions
export interface ContentTypeDetail extends ContentTypeWithFields {
  entry_count: number
}

// Dashboard stats
export interface DashboardStats {
  total_entries: number
  published_entries: number
  draft_entries: number
  entries_by_type: { type_id: string; type_name: string; count: number }[]
  recent_entries: Entry[]
  total_media: number
  total_tags: number
}
