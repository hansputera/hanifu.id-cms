import { createFileRoute } from '@tanstack/react-router'
import { useMediaList, useUploadMedia, useDeleteMedia } from '@/hooks'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Upload, Trash2, Copy, Image as ImageIcon } from 'lucide-react'
import { formatDate, formatFileSize } from '@/lib/utils'
import { useState, useRef } from 'react'

export const Route: any = createFileRoute('/_authenticated/media')({
  component: MediaPage,
})

function MediaPage() {
  const [page, setPage] = useState(1)
  const { data, isLoading } = useMediaList(page)
  const uploadMedia = useUploadMedia()
  const deleteMedia = useDeleteMedia()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      await uploadMedia.mutateAsync({ file })
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Media Library</h1>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.mp4,.webm"
            onChange={handleUpload}
            className="hidden"
          />
          <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
            <Upload className="mr-2 h-4 w-4" />
            {uploading ? 'Uploading...' : 'Upload File'}
          </Button>
        </div>
      </div>

      {/* Media Grid */}
      {isLoading ? (
        <div className="text-center text-muted-foreground p-8">Loading...</div>
      ) : !data?.data?.length ? (
        <div className="text-center text-muted-foreground p-8">
          No media files yet. Upload your first file.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {data.data.map((media) => (
              <Card key={media.id} className="group relative overflow-hidden">
                <div className="aspect-square bg-muted">
                  {media.mime_type.startsWith('image/') ? (
                    <img
                      src={media.r2_url}
                      alt={media.alt_text || media.original_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <ImageIcon className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <CardContent className="p-3">
                  <p className="text-sm font-medium truncate">{media.original_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(media.size_bytes)} · {formatDate(media.created_at)}
                  </p>
                </CardContent>
                {/* Hover Actions */}
                <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button size="sm" variant="secondary" onClick={() => copyUrl(media.r2_url)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      if (confirm('Delete this file?')) {
                        deleteMedia.mutate(media.id)
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Pagination */}
          {data.total_pages > 1 && (
            <div className="flex justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <span className="flex items-center px-4 text-sm text-muted-foreground">
                Page {data.page} of {data.total_pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.total_pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
