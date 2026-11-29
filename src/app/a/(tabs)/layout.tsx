import type { ReactNode } from 'react'
import { PAGE_WIDTH } from '@/components/layout/screen'
import { cn } from '@/lib/utils'
import { AdminNav } from '@/components/layout/admin-nav'

export default function AdminTabsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <main className={cn('mx-auto w-full px-5 pb-28', PAGE_WIDTH)}>{children}</main>
      <AdminNav />
    </>
  )
}
