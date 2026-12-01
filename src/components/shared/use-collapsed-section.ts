'use client'

import { useCallback, useSyncExternalStore } from 'react'

// Collapsed sections (course pages, the Admin's student page), remembered on this device so opening
// a lesson and coming back keeps a long section folded away. It is only a viewing preference: it
// stays in the browser, and a blocked storage falls back to memory for this page load.

const keyOf = (sectionId: string) => `studymate:section-collapsed:${sectionId}`
/** Used only when localStorage throws (private mode, blocked site data). */
const fallback = new Map<string, boolean>()
const listeners = new Set<() => void>()

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  window.addEventListener('storage', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onChange)
  }
}

function isCollapsed(sectionId: string) {
  try {
    return localStorage.getItem(keyOf(sectionId)) === '1'
  } catch {
    return fallback.get(sectionId) ?? false
  }
}

function setCollapsed(sectionId: string, collapsed: boolean) {
  try {
    if (collapsed) localStorage.setItem(keyOf(sectionId), '1')
    else localStorage.removeItem(keyOf(sectionId))
  } catch {
    fallback.set(sectionId, collapsed)
  }
  for (const listener of listeners) listener()
}

/**
 * Whether the section is collapsed, and a toggle. `sectionId` is the section's id, prefixed when a
 * page keeps its own choice (e.g. `student-detail:{id}`). The server renders every section expanded.
 */
export function useCollapsedSection(sectionId: string) {
  const collapsed = useSyncExternalStore(
    subscribe,
    () => isCollapsed(sectionId),
    () => false,
  )
  const toggle = useCallback(() => setCollapsed(sectionId, !isCollapsed(sectionId)), [sectionId])
  return [collapsed, toggle] as const
}
