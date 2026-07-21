import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { FieldDefinition } from '@repo/shared'

interface DynamicFieldProps {
  field: FieldDefinition
  value: unknown
  onChange: (value: unknown) => void
}

export function DynamicField({ field, value, onChange }: DynamicFieldProps) {
  const options = field.options ? JSON.parse(field.options) : null

  switch (field.field_type) {
    case 'text':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <Input
            id={field.field_key}
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.description || ''}
          />
        </div>
      )

    case 'textarea':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <textarea
            id={field.field_key}
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            rows={4}
            className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder={field.description || ''}
          />
        </div>
      )

    case 'markdown':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <textarea
            id={field.field_key}
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            rows={8}
            className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono"
            placeholder={field.description || 'Markdown content...'}
          />
        </div>
      )

    case 'date':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <Input
            id={field.field_key}
            type="date"
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      )

    case 'boolean':
      return (
        <div className="flex items-center gap-2">
          <input
            id={field.field_key}
            type="checkbox"
            checked={!!value}
            onChange={(e) => onChange(e.target.checked)}
            className="h-4 w-4"
          />
          <Label htmlFor={field.field_key}>{field.label}</Label>
        </div>
      )

    case 'number':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <Input
            id={field.field_key}
            type="number"
            value={(value as number) ?? ''}
            onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
          />
        </div>
      )

    case 'image':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <Input
            id={field.field_key}
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Image URL or upload..."
          />
          {value ? (
            <img
              src={String(value)}
              alt={field.label}
              className="mt-2 h-32 w-32 object-cover rounded-md"
            />
          ) : null}
        </div>
      )

    case 'select':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <select
            id={field.field_key}
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">Select...</option>
            {options?.select?.map((opt: { label: string; value: string }) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )

    case 'tags':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <Input
            id={field.field_key}
            value={Array.isArray(value) ? (value as string[]).join(', ') : ''}
            onChange={(e) =>
              onChange(
                e.target.value
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean)
              )
            }
            placeholder="tag1, tag2, tag3"
          />
          <p className="text-xs text-muted-foreground">Comma-separated</p>
        </div>
      )

    case 'json':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <textarea
            id={field.field_key}
            value={value ? JSON.stringify(value, null, 2) : ''}
            onChange={(e) => {
              try {
                onChange(JSON.parse(e.target.value))
              } catch {
                onChange(e.target.value)
              }
            }}
            rows={4}
            className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono"
          />
        </div>
      )

    case 'slug':
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label}</Label>
          <Input
            id={field.field_key}
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="url-friendly-slug"
          />
        </div>
      )

    default:
      return (
        <div className="space-y-2">
          <Label htmlFor={field.field_key}>{field.label} ({field.field_type})</Label>
          <Input
            id={field.field_key}
            value={String(value || '')}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      )
  }
}
