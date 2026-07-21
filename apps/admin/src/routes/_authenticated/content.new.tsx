import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useContentTypes, useCreateEntry } from '@/hooks'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useState } from 'react'

export const Route: any = createFileRoute('/_authenticated/content/new')({
  component: NewEntry,
})

function NewEntry() {
  const navigate = useNavigate()
  const { data: contentTypes, isLoading: typesLoading } = useContentTypes()
  const createEntry = useCreateEntry()

  const [selectedType, setSelectedType] = useState('')
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedType || !title) return

    createEntry.mutate(
      {
        content_type_id: selectedType,
        title,
        slug: slug || undefined,
      },
      {
        onSuccess: (data: any) => {
          navigate({
            to: '/content/$type/$id/edit',
            params: { type: selectedType, id: data.data.id },
          })
        },
      }
    )
  }

  if (typesLoading) {
    return <div className="p-8 text-center text-muted-foreground">Loading content types...</div>
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">New Entry</h1>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Create New Entry</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Content Type Selector */}
            <div className="space-y-2">
              <Label htmlFor="type">Content Type *</Label>
              <select
                id="type"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                required
              >
                <option value="">Select a content type...</option>
                {contentTypes?.data?.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (!slug) {
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^\w\s-]/g, '')
                        .replace(/[\s_]+/g, '-')
                        .substring(0, 200)
                    )
                  }
                }}
                placeholder="Enter title..."
                required
              />
            </div>

            {/* Slug */}
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input
                id="slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto-generated-from-title"
              />
              <p className="text-xs text-muted-foreground">
                Leave empty to auto-generate from title
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="mt-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate({ to: '/content' })}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={createEntry.isPending}>
            {createEntry.isPending ? 'Creating...' : 'Create Entry'}
          </Button>
        </div>
      </form>
    </div>
  )
}
