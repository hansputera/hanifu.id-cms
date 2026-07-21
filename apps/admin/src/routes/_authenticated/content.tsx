import { createFileRoute, Link } from '@tanstack/react-router'
import { useEntries, useContentTypes, useDeleteEntry, usePublishEntry, useUnpublishEntry } from '@/hooks'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Plus, Search, Trash2, Eye, EyeOff, Edit } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import { useState } from 'react'
import type { EntryStatus } from '@repo/shared'

export const Route: any = createFileRoute('/_authenticated/content')({
  validateSearch: (search: Record<string, unknown>) => ({
    type: (search.type as string) || undefined,
    status: (search.status as EntryStatus | 'all') || 'all',
    page: Number(search.page) || 1,
    search: (search.search as string) || undefined,
  }),
  component: ContentList,
})

function ContentList() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const [searchInput, setSearchInput] = useState(search.search || '')

  const { data: contentTypes } = useContentTypes()
  const { data, isLoading } = useEntries({
    type: search.type,
    status: search.status,
    page: search.page,
    limit: 20,
    search: search.search,
  })

  const deleteEntry = useDeleteEntry()
  const publishEntry = usePublishEntry()
  const unpublishEntry = useUnpublishEntry()

  const handleSearch = () => {
    navigate({ search: { ...search, search: searchInput || undefined, page: 1 } })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Content</h1>
        <Link to="/content/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Entry
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search entries..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="w-64"
          />
          <Button variant="secondary" onClick={handleSearch}>Search</Button>
        </div>

        {/* Type filter */}
        <div className="flex gap-1">
          <Button
            variant={!search.type ? 'default' : 'outline'}
            size="sm"
            onClick={() => navigate({ search: { ...search, type: undefined, page: 1 } })}
          >
            All Types
          </Button>
          {contentTypes?.data?.map((ct) => (
            <Button
              key={ct.id}
              variant={search.type === ct.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => navigate({ search: { ...search, type: ct.id, page: 1 } })}
            >
              {ct.name}
            </Button>
          ))}
        </div>

        {/* Status filter */}
        <div className="flex gap-1">
          {(['all', 'published', 'draft'] as const).map((status) => (
            <Button
              key={status}
              variant={search.status === status ? 'default' : 'outline'}
              size="sm"
              onClick={() => navigate({ search: { ...search, status, page: 1 } })}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {/* Content Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading...</div>
          ) : !data?.data?.length ? (
            <div className="p-8 text-center text-muted-foreground">No entries found</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Title</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Type</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Updated</th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((entry) => (
                  <tr key={entry.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3">
                      <Link
                        to="/content/$type/$id/edit"
                        params={{ type: entry.content_type_id, id: entry.id }}
                        className="font-medium hover:underline"
                      >
                        {entry.title}
                      </Link>
                      {entry.excerpt && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{entry.excerpt}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{entry.content_type_id}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                          entry.status === 'published'
                            ? 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {formatDate(entry.updated_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Link
                          to="/content/$type/$id/edit"
                          params={{ type: entry.content_type_id, id: entry.id }}
                        >
                          <Button variant="ghost" size="sm">
                            <Edit className="h-4 w-4" />
                          </Button>
                        </Link>
                        {entry.status === 'draft' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => publishEntry.mutate(entry.id)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => unpublishEntry.mutate(entry.id)}
                          >
                            <EyeOff className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (confirm('Delete this entry?')) {
                              deleteEntry.mutate(entry.id)
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {data && data.total_pages > 1 && (
        <div className="flex justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={search.page <= 1}
            onClick={() => navigate({ search: { ...search, page: search.page - 1 } })}
          >
            Previous
          </Button>
          <span className="flex items-center px-4 text-sm text-muted-foreground">
            Page {data.page} of {data.total_pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={search.page >= data.total_pages}
            onClick={() => navigate({ search: { ...search, page: search.page + 1 } })}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  )
}
