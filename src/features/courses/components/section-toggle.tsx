'use client'

import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

// Section heading button on the admin and student course pages: chevron, title and lesson count.
// The chevron is always shown (pointing down when open), so it is clear the heading folds the section.

export function SectionToggle({
  title,
  countLabel,
  collapsed,
  onToggle,
  titleId,
  controls,
  className,
}: {
  title: string
  countLabel: string
  collapsed: boolean
  onToggle: () => void
  /** id of the title, which names the section region */
  titleId: string
  /** id of the lesson list this button shows and hides */
  controls: string
  className?: string
}) {
  return (
    <button
      type="button"
      aria-expanded={!collapsed}
      aria-controls={controls}
      onClick={onToggle}
      className={cn(
        'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-left text-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      <ChevronRight
        aria-hidden
        className={cn(
          'size-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
          !collapsed && 'rotate-90',
        )}
      />
      <span id={titleId} className="min-w-0 truncate font-semibold">
        {title}
      </span>
      <span className={cn('shrink-0 text-muted-foreground', collapsed && 'ml-auto')}>
        {!collapsed && '· '}
        {countLabel}
      </span>
    </button>
  )
}
