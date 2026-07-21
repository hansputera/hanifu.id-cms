import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { RotateCcw } from 'lucide-react'
import { formatDate } from '@/lib/utils'

interface Revision {
  id: string
  revision_number: number
  title: string
  status: string
  author_name: string | null
  note: string | null
  created_at: string
}

interface RevisionHistoryProps {
  revisions: Revision[]
  onRestore: (revId: string) => void
}

export function RevisionHistory({ revisions, onRestore }: RevisionHistoryProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Revision History</CardTitle>
      </CardHeader>
      <CardContent>
        {revisions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No revisions yet</p>
        ) : (
          <div className="space-y-3">
            {revisions.map((rev) => (
              <div
                key={rev.id}
                className="flex items-start justify-between rounded-md border p-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    Revision #{rev.revision_number}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(rev.created_at)}
                    {rev.author_name && ` · ${rev.author_name}`}
                  </p>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                      rev.status === 'published'
                        ? 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                        : 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                    }`}
                  >
                    {rev.status}
                  </span>
                  {rev.note && (
                    <p className="text-xs text-muted-foreground italic">{rev.note}</p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (confirm('Restore this revision? Current changes will be saved as a new revision.')) {
                      onRestore(rev.id)
                    }
                  }}
                >
                  <RotateCcw className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
