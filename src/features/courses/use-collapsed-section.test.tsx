import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { useCollapsedSection } from './use-collapsed-section'

function Section({ id }: { id: string }) {
  const [collapsed, toggle] = useCollapsedSection(id)
  return (
    <button type="button" aria-expanded={!collapsed} onClick={toggle}>
      {id}
    </button>
  )
}

const expanded = (name: string) =>
  screen.getByRole('button', { name }).getAttribute('aria-expanded') === 'true'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('useCollapsedSection', () => {
  test('a section starts expanded', () => {
    render(<Section id="a" />)
    expect(expanded('a')).toBe(true)
  })

  test('a collapsed section stays collapsed after leaving and coming back', async () => {
    const { unmount } = render(<Section id="a" />)
    await userEvent.click(screen.getByRole('button', { name: 'a' }))
    unmount()

    render(<Section id="a" />)
    expect(expanded('a')).toBe(false)
  })

  test('collapsing one section leaves the others expanded', async () => {
    render(
      <>
        <Section id="a" />
        <Section id="b" />
      </>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'a' }))
    expect(expanded('a')).toBe(false)
    expect(expanded('b')).toBe(true)
  })

  test('tapping again expands it', async () => {
    render(<Section id="a" />)
    await userEvent.click(screen.getByRole('button', { name: 'a' }))
    await userEvent.click(screen.getByRole('button', { name: 'a' }))
    expect(expanded('a')).toBe(true)
  })

  test('still toggles when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    render(<Section id="a" />)
    await userEvent.click(screen.getByRole('button', { name: 'a' }))
    expect(expanded('a')).toBe(false)
  })
})
