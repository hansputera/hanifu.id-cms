import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEntry, useUpdateEntry, useRevisions, useRestoreRevision, useFields } from '@/hooks'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DynamicField } from '@/components/forms/DynamicField'
import { RevisionHistory } from '@/components/revisions/RevisionHistory'
import { Save, ArrowLeft, History } from 'lucide-react'
import { useState, useEffect } from 'react'

export const Route: any = createFileRoute('/_authenticated/content/$type/$id/edit')({
  component: EditEntry,
} as any)

function EditEntry() {
  const { type, id } = Route.useParams()
  const navigate = useNavigate()

  const { data: entry, isLoading: entryLoading } = useEntry(id)
  const { data: fieldsData } = useFields(type)
  const updateEntry = useUpdateEntry()
  const { data: revisionsData } = useRevisions(id)
  const restoreRevision = useRestoreRevision()

  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [status, setStatus] = useState<'draft' | 'published'>('draft')
  const [coverImage, setCoverImage] = useState('')
  const [excerpt, setExcerpt] = useState('')
  const [publishedAt, setPublishedAt] = useState('')
  const [dynamicData, setDynamicData] = useState<Record<string, unknown>>({})
  const [tags, setTags] = useState<string[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [showRevisions, setShowRevisions] = useState(false)

  // Populate form when entry loads
  useEffect(() => {
    if (entry?.data) {
      const e = entry.data
      setTitle(e.title)
      setSlug(e.slug)
      setStatus(e.status === 'published' ? 'published' : 'draft')
      setCoverImage(e.cover_image || '')
      setExcerpt(e.excerpt || '')
      const pubDate = e.published_at
      setPublishedAt(pubDate ? pubDate.split('T')[0]! : '')
      setDynamicData(e.data || {})
      setTags(e.tags?.map((t: any) => t.name) || [])
      setCategories(e.categories?.map((c: any) => c.name) || [])
    }
  }, [entry])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    updateEntry.mutate(
      {
        id,
        title,
        slug,
        status,
        cover_image: coverImage || undefined,
        excerpt: excerpt || undefined,
        published_at: publishedAt || undefined,
        data: dynamicData,
        tags,
        categories,
      },
      {
        onSuccess: () => {
          // Stay on page, show success
        },
      }
    )
  }

  if (entryLoading) {
    return <div className="p-8 text-center text-muted-foreground">Loading entry...</div>
  }

  if (!entry?.data) {
    return <div className="p-8 text-center text-muted-foreground">Entry not found</div>
  }

  const fields = fieldsData?.data || []

  return (
    <div className="flex gap-6">
      {/* Main Form */}
      <div className="flex-1 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => navigate({ to: '/content' })}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-3xl font-bold">Edit Entry</h1>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setShowRevisions(!showRevisions)}
            >
              <History className="mr-2 h-4 w-4" />
              Revisions ({revisionsData?.data?.length || 0})
            </Button>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Basic Fields */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="slug">Slug</Label>
                <Input
                  id="slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <select
                  id="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="excerpt">Excerpt</Label>
                <textarea
                  id="excerpt"
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  rows={2}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cover">Cover Image URL</Label>
                <Input
                  id="cover"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="publishedAt">Published Date</Label>
                <Input
                  id="publishedAt"
                  type="date"
                  value={publishedAt}
                  onChange={(e) => setPublishedAt(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Dynamic Fields */}
          {fields.filter(f => !['title', 'slug', 'draft', 'description', 'cover_image', 'published', 'updated', 'tags', 'category', 'lang'].includes(f.field_key)).length > 0 && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Custom Fields</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {fields
                  .filter(f => !['title', 'slug', 'draft', 'description', 'cover_image', 'published', 'updated', 'tags', 'category', 'lang'].includes(f.field_key))
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map((field) => (
                    <DynamicField
                      key={field.id}
                      field={field}
                      value={dynamicData[field.field_key]}
                      onChange={(value) =>
                        setDynamicData((prev) => ({ ...prev, [field.field_key]: value }))
                      }
                    />
                  ))}
              </CardContent>
            </Card>
          )}

          {/* Tags */}
          {fields.some(f => f.field_key === 'tags') && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Tags</CardTitle>
              </CardHeader>
              <CardContent>
                <Input
                  value={tags.join(', ')}
                  onChange={(e) => setTags(e.target.value.split(',').map(t => t.trim()).filter(Boolean))}
                  placeholder="tag1, tag2, tag3"
                />
                <p className="text-xs text-muted-foreground mt-1">Comma-separated tags</p>
              </CardContent>
            </Card>
          )}

          {/* Categories */}
          {fields.some(f => f.field_key === 'category') && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Category</CardTitle>
              </CardHeader>
              <CardContent>
                <Input
                  value={categories[0] || ''}
                  onChange={(e) => setCategories(e.target.value ? [e.target.value] : [])}
                  placeholder="Category name"
                />
              </CardContent>
            </Card>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate({ to: '/content' })}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={updateEntry.isPending}>
              <Save className="mr-2 h-4 w-4" />
              {updateEntry.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>

      {/* Revision History Sidebar */}
      {showRevisions && (
        <div className="w-80 shrink-0">
          <RevisionHistory
            revisions={revisionsData?.data || []}
            onRestore={(revId) => restoreRevision.mutate({ entryId: id, revId })}
          />
        </div>
      )}
    </div>
  )
}
