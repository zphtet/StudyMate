import { expect, test } from '@playwright/test'
import { expectNoSeriousA11yViolations } from './fixtures/a11y'
import { assignCourse, linkStudent, seedCourse } from './fixtures/courses'
import { createConfirmedUser, signIn } from './fixtures/users'

// The Admin's student page (contracts/ui-routes.md › Student) lists each course's lessons by section,
// numbered across the course, and a section folds away until the Admin opens it again.

test('the Admin sees a student’s lessons by section and can fold a section away', async ({
  page,
}) => {
  test.slow()
  const admin = await createConfirmedUser({ role: 'admin', displayName: 'Zin' })
  const student = await createConfirmedUser({ role: 'student', displayName: 'May' })
  await linkStudent(student.id, admin.id)
  const { courseId } = await seedCourse({
    ownerId: admin.id,
    title: 'Office basics',
    sections: ['Computer Basic', 'Power Point', 'Excel'],
    lessons: [
      { title: 'Welcome' },
      { title: 'Mouse', section: 0 },
      { title: 'Keyboard', section: 0 },
      { title: 'Slides', section: 1 },
      { title: 'Charts', section: 2, status: 'draft' },
    ],
  })
  await assignCourse(courseId, student.id, admin.id)

  await signIn(page, admin)
  await page.goto(`/a/students/${student.id}`)

  const computerBasic = page.getByRole('button', { name: /^Computer Basic/ })
  await expect(computerBasic).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('button', { name: /^Power Point/ })).toBeVisible()
  // A section with no published lessons is left out.
  await expect(page.getByRole('button', { name: /^Excel/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Slides/ })).toContainText('4')
  await expectNoSeriousA11yViolations(page)

  await computerBasic.click()
  await expect(computerBasic).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('link', { name: /Mouse/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Welcome/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Slides/ })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: /^Computer Basic/ })).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  await expect(page.getByRole('link', { name: /Mouse/ })).toHaveCount(0)
})
