import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/utils'
import type {
  ContentType,
  ContentTypeWithFields,
  Entry,
  EntryWithData,
  FieldDefinition,
  Media,
  User,
  Tag,
  Category,
  DashboardStats,
  EntryStatus,
} from '@repo/shared'

// Content Types
export function useContentTypes() {
  return useQuery({
    queryKey: ['content-types'],
    queryFn: () => apiFetch<{ data: (ContentType & { entry_count: number })[] }>('/content-types'),
  })
}

export function useContentType(id: string) {
  return useQuery({
    queryKey: ['content-types', id],
    queryFn: () => apiFetch<{ data: ContentTypeWithFields }>(`/content-types/${id}`),
    enabled: !!id,
  })
}

export function useCreateContentType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { id: string; name: string; description?: string; icon?: string }) =>
      apiFetch('/content-types', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['content-types'] }),
  })
}

export function useUpdateContentType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; description?: string; icon?: string }) =>
      apiFetch(`/content-types/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['content-types'] })
      queryClient.invalidateQueries({ queryKey: ['content-types', variables.id] })
    },
  })
}

export function useDeleteContentType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/content-types/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['content-types'] }),
  })
}

// Entries
export function useEntries(params: {
  type?: string
  status?: EntryStatus | 'all'
  page?: number
  limit?: number
  search?: string
}) {
  const searchParams = new URLSearchParams()
  if (params.type) searchParams.set('type', params.type)
  if (params.status) searchParams.set('status', params.status)
  if (params.page) searchParams.set('page', String(params.page))
  if (params.limit) searchParams.set('limit', String(params.limit))
  if (params.search) searchParams.set('search', params.search)

  return useQuery({
    queryKey: ['entries', params],
    queryFn: () =>
      apiFetch<{
        data: Entry[]
        total: number
        page: number
        limit: number
        total_pages: number
      }>(`/entries?${searchParams.toString()}`),
  })
}

export function useEntry(id: string) {
  return useQuery({
    queryKey: ['entries', id],
    queryFn: () => apiFetch<{ data: EntryWithData & { tags: Tag[]; categories: Category[]; revision_count: number } }>(`/entries/${id}`),
    enabled: !!id,
  })
}

export function useCreateEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: {
      content_type_id: string
      title: string
      slug?: string
      status?: EntryStatus
      cover_image?: string
      excerpt?: string
      published_at?: string
      data?: Record<string, unknown>
      tags?: string[]
      categories?: string[]
    }) => apiFetch('/entries', { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entries'] }),
  })
}

export function useUpdateEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: {
      id: string
      title?: string
      slug?: string
      status?: EntryStatus
      cover_image?: string
      excerpt?: string
      published_at?: string
      data?: Record<string, unknown>
      tags?: string[]
      categories?: string[]
      revision_note?: string
    }) => apiFetch(`/entries/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['entries'] })
      queryClient.invalidateQueries({ queryKey: ['entries', variables.id] })
    },
  })
}

export function useDeleteEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/entries/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entries'] }),
  })
}

export function usePublishEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/entries/${id}/publish`, { method: 'POST' }),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['entries'] })
      queryClient.invalidateQueries({ queryKey: ['entries', id] })
    },
  })
}

export function useUnpublishEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/entries/${id}/unpublish`, { method: 'POST' }),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['entries'] })
      queryClient.invalidateQueries({ queryKey: ['entries', id] })
    },
  })
}

// Fields
export function useFields(contentTypeId: string) {
  return useQuery({
    queryKey: ['fields', contentTypeId],
    queryFn: () => apiFetch<{ data: FieldDefinition[] }>(`/content-types/${contentTypeId}/fields`),
    enabled: !!contentTypeId,
  })
}

export function useCreateField() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      contentTypeId,
      ...data
    }: {
      contentTypeId: string
      field_key: string
      field_type: string
      label: string
      description?: string
      required?: boolean
      default_value?: string
      options?: string
      sort_order?: number
    }) =>
      apiFetch(`/content-types/${contentTypeId}/fields`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['fields', variables.contentTypeId] })
      queryClient.invalidateQueries({ queryKey: ['content-types', variables.contentTypeId] })
    },
  })
}

export function useUpdateField() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      contentTypeId,
      ...data
    }: {
      id: string
      contentTypeId: string
      label?: string
      description?: string
      required?: boolean
      sort_order?: number
    }) =>
      apiFetch(`/field-definitions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['fields', variables.contentTypeId] })
    },
  })
}

export function useDeleteField() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: string; contentTypeId: string }) =>
      apiFetch(`/field-definitions/${id}`, { method: 'DELETE' }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['fields', variables.contentTypeId] })
    },
  })
}

// Media
export function useMediaList(page = 1, limit = 30) {
  return useQuery({
    queryKey: ['media', page, limit],
    queryFn: () =>
      apiFetch<{
        data: Media[]
        total: number
        page: number
        limit: number
        total_pages: number
      }>(`/media?page=${page}&limit=${limit}`),
  })
}

export function useUploadMedia() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, alt_text }: { file: File; alt_text?: string }) => {
      const formData = new FormData()
      formData.append('file', file)
      if (alt_text) formData.append('alt_text', alt_text)

      const res = await fetch('/api/v1/media/upload', {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) throw new Error('Upload failed')
      return res.json()
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['media'] }),
  })
}

export function useDeleteMedia() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/media/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['media'] }),
  })
}

// Users
export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<{ data: User[] }>('/users'),
  })
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      apiFetch(`/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}

// Dashboard Stats
export function useDashboardStats() {
  return useQuery({
    queryKey: ['stats'],
    queryFn: () => apiFetch<DashboardStats>('/stats'),
  })
}

// Revisions
export function useRevisions(entryId: string) {
  return useQuery({
    queryKey: ['revisions', entryId],
    queryFn: () => apiFetch<{ data: any[] }>(`/entries/${entryId}/revisions`),
    enabled: !!entryId,
  })
}

export function useRestoreRevision() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ entryId, revId }: { entryId: string; revId: string }) =>
      apiFetch(`/entries/${entryId}/revisions/restore/${revId}`, { method: 'POST' }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['entries', variables.entryId] })
      queryClient.invalidateQueries({ queryKey: ['revisions', variables.entryId] })
    },
  })
}

// Tags & Categories
export function useTags(type?: string) {
  return useQuery({
    queryKey: ['tags', type],
    queryFn: () => {
      const params = type ? `?type=${type}` : ''
      return apiFetch<{ data: (Tag & { count: number })[] }>(`/public/tags${params}`)
    },
  })
}

export function useCategories(type?: string) {
  return useQuery({
    queryKey: ['categories', type],
    queryFn: () => {
      const params = type ? `?type=${type}` : ''
      return apiFetch<{ data: (Category & { count: number })[] }>(`/public/categories${params}`)
    },
  })
}
