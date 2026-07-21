import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useContentType, useUpdateContentType, useFields, useCreateField, useDeleteField } from '@/hooks'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft, Plus, Trash2, GripVertical } from 'lucide-react'
import { useState } from 'react'
import type { FieldType } from '@repo/shared'

export const Route: any = createFileRoute('/_authenticated/content-types/$id/edit')({
  component: EditContentType,
})

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'textarea', label: 'Textarea' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'date', label: 'Date' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'number', label: 'Number' },
  { value: 'image', label: 'Image' },
  { value: 'select', label: 'Select' },
  { value: 'tags', label: 'Tags' },
  { value: 'json', label: 'JSON' },
  { value: 'slug', label: 'Slug' },
]

function EditContentType() {
  const { id } = Route.useParams()
  const navigate = useNavigate()

  const { data: contentType, isLoading } = useContentType(id)
  const { data: fieldsData } = useFields(id)
  const updateType = useUpdateContentType()
  const createField = useCreateField()
  const deleteField = useDeleteField()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [showAddField, setShowAddField] = useState(false)
  const [newField, setNewField] = useState({
    field_key: '',
    field_type: 'text' as FieldType,
    label: '',
    description: '',
    required: false,
  })

  // Populate form
  if (contentType?.data && name === '' && description === '') {
    setName(contentType.data.name)
    setDescription(contentType.data.description || '')
  }

  const handleUpdateType = (e: React.FormEvent) => {
    e.preventDefault()
    updateType.mutate({ id, name, description: description || undefined })
  }

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault()
    createField.mutate(
      {
        contentTypeId: id,
        ...newField,
      },
      {
        onSuccess: () => {
          setShowAddField(false)
          setNewField({ field_key: '', field_type: 'text', label: '', description: '', required: false })
        },
      }
    )
  }

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">Loading...</div>
  }

  const fields = fieldsData?.data || []

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate({ to: '/content-types' })}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-3xl font-bold">Edit: {contentType?.data?.name}</h1>
      </div>

      {/* Basic Info */}
      <Card>
        <CardHeader>
          <CardTitle>Content Type Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdateType} className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={updateType.isPending}>
                {updateType.isPending ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Fields */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Fields ({fields.length})</CardTitle>
          <Button size="sm" onClick={() => setShowAddField(!showAddField)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Field
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Add Field Form */}
          {showAddField && (
            <form onSubmit={handleAddField} className="rounded-md border p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Field Key *</Label>
                  <Input
                    value={newField.field_key}
                    onChange={(e) =>
                      setNewField({
                        ...newField,
                        field_key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
                      })
                    }
                    placeholder="field_name"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Label *</Label>
                  <Input
                    value={newField.label}
                    onChange={(e) => setNewField({ ...newField, label: e.target.value })}
                    placeholder="Field Label"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Type *</Label>
                  <select
                    value={newField.field_type}
                    onChange={(e) =>
                      setNewField({ ...newField, field_type: e.target.value as FieldType })
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    {FIELD_TYPES.map((ft) => (
                      <option key={ft.value} value={ft.value}>
                        {ft.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end gap-2">
                  <input
                    id="field-required"
                    type="checkbox"
                    checked={newField.required}
                    onChange={(e) => setNewField({ ...newField, required: e.target.checked })}
                    className="h-4 w-4"
                  />
                  <Label htmlFor="field-required">Required</Label>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Input
                  value={newField.description}
                  onChange={(e) => setNewField({ ...newField, description: e.target.value })}
                  placeholder="Help text for this field"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAddField(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={createField.isPending}>
                  {createField.isPending ? 'Adding...' : 'Add Field'}
                </Button>
              </div>
            </form>
          )}

          {/* Existing Fields */}
          {fields.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No fields defined. Add fields to customize this content type.
            </p>
          ) : (
            <div className="space-y-2">
              {fields.sort((a, b) => a.sort_order - b.sort_order).map((field) => (
                <div
                  key={field.id}
                  className="flex items-center justify-between rounded-md border p-3"
                >
                  <div className="flex items-center gap-3">
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{field.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {field.field_key} · {field.field_type}
                        {field.required && ' · required'}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (confirm(`Delete field "${field.label}"?`)) {
                        deleteField.mutate({ id: field.id, contentTypeId: id })
                      }
                    }}
                  >
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
