import { PageSkeleton } from '@/components/layout/page-skeleton'
import { PAGE_WIDTH } from '@/components/layout/screen'
import { cn } from '@/lib/utils'

// Shown instantly while a section's layout checks the session (e.g. sign-in → /s/today).
export default function Loading() {
  return (
    <div className={cn('mx-auto w-full px-5', PAGE_WIDTH)}>
      <PageSkeleton />
    </div>
  )
}
