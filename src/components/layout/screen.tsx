import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Width of every app page: a phone column, and 672 px from 1024 px so desktop isn't a narrow strip.
 * The tab layouts, the tab bar and BottomBar use it too, so content and bars line up. Sign-in,
 * sign-up and the Admin welcome page stay narrow (AuthShell): they are single short forms.
 */
export const PAGE_WIDTH = 'max-w-md lg:max-w-2xl'

/** Full-screen page without the tab bar (course, lesson and editor screens; spec 002). */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn('mx-auto w-full px-5 pb-32', PAGE_WIDTH, className)}>{children}</main>
}

/** Sticky action bar at the bottom of a full-screen form (≥ 44 px buttons, safe-area aware). */
export function BottomBar({
  children,
  className,
  contentClassName,
}: {
  children: ReactNode
  className?: string
  contentClassName?: string
}) {
  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur',
        className,
      )}
    >
      {/* Padding inside the width, like Screen, so the buttons line up with the page content. */}
      <div
        className={cn('mx-auto flex w-full items-center gap-3 px-5', PAGE_WIDTH, contentClassName)}
      >
        {children}
      </div>
    </div>
  )
}
