import { createFileRoute, Link } from '@tanstack/react-router'
import { useContentTypes, useCreateContentType, useDeleteContentType } from '@/hooks'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, Trash2, Edit, Layers } from 'lucide-react'
import { useState } from 'react'

export const Route: any = createFileRoute('/_authenticated/content-types')({
  component: ContentTypesPage,
})

function ContentTypesPage() {
  const { data, isLoading } = useContentTypes()
  const createType = useCreateContentType()
  const deleteType = useDeleteContentType()

  const [showCreate, setShowCreate] = useState(false)
  const [newId, setNewId] = useState('')
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    createType.mutate(
      { id: newId, name: newName, description: newDesc || undefined },
      {
        onSuccess: () => {
          setShowCreate(false)
          setNewId('')
          setNewName('')
          setNewDesc('')
        },
      }
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Content Types</h1>
        <Button onClick={() => setShowCreate(!showCreate)}>
          <Plus className="mr-2 h-4 w-4" />
          New Type
        </Button>
      </div>

      {/* Create Form */}
      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Create Content Type</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="ct-id">ID *</Label>
                  <Input
                    id="ct-id"
                    value={newId}
                    onChange={(e) => setNewId(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                    placeholder="my-content-type"
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Lowercase alphanumeric with hyphens
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ct-name">Name *</Label>
                  <Input
                    id="ct-name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="My Content Type"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ct-desc">Description</Label>
                <Input
                  id="ct-desc"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What is this content type for?"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createType.isPending}>
                  {createType.isPending ? 'Creating...' : 'Create'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Content Type List */}
      {isLoading ? (
        <div className="text-center text-muted-foreground p-8">Loading...</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data?.data?.map((ct) => (
            <Card key={ct.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-3">
                  <Layers className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <CardTitle className="text-lg">{ct.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">{ct.id}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Link to="/content-types/$id/edit" params={{ id: ct.id }}>
                    <Button variant="ghost" size="sm">
                      <Edit className="h-4 w-4" />
                    </Button>
                  </Link>
                  {!['post', 'page', 'portfolio', 'license'].includes(ct.id) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (confirm(`Delete content type "${ct.name}"?`)) {
                          deleteType.mutate(ct.id)
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {ct.description && (
                  <p className="text-sm text-muted-foreground">{ct.description}</p>
                )}
                <p className="text-sm mt-2">
                  <span className="font-medium">{ct.entry_count}</span> entries
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
