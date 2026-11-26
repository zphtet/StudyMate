'use server'

import { after } from 'next/server'
import { action } from '@/lib/action'
import { requireAdminOf, requireAdminOfAll, requireRole } from '@/server/auth/guards'
import { dispatch } from '@/server/notifications/dispatch'
import { resendSender } from '@/server/notifications/email'
import { webPushSender } from '@/server/notifications/push'
import * as messages from './messages-repo'
import * as repo from './repo'
import {
  messageIdSchema,
  ruleIdSchema,
  saveRuleSchema,
  scheduleMessageSchema,
  sendTestPushSchema,
  setRuleEnabledSchema,
  updateMessageSchema,
} from './schemas'

// Spec 006 writes for the Admin's rules and messages (contracts/server-actions.md › Rules, › Messages).
// Each starts with
// `requireRole('admin')`, or `requireAdminOf` when a student is named (it checks the role too). The
// Admin's id always comes from the guard.

/** The guard for a rule that applies to one student, or to All students (null). */
const adminFor = (studentId: string | null) =>
  studentId ? requireAdminOf(studentId) : requireRole('admin')

/** Create or edit a rule (US2 scenarios 1, 2). rule_not_found. */
export const saveRule = action(saveRuleSchema, async (input) =>
  repo.saveRule((await adminFor(input.studentId)).id, input),
)

/** The switch on a rule row (US2 scenario 4). rule_not_found. */
export const setRuleEnabled = action(setRuleEnabledSchema, async (input) =>
  repo.setRuleEnabled((await requireRole('admin')).id, input),
)

export const deleteRule = action(ruleIdSchema, async (input) =>
  repo.deleteRule((await requireRole('admin')).id, input),
)

/** "Send test to my phone" (US2 scenario 5). push_no_device, push_quiet_now. */
export const sendTestPush = action(sendTestPushSchema, async (input) => {
  const me = await adminFor(input.studentId)
  return repo.sendTestPush(me, input, { sender: webPushSender, now: new Date() })
})

/** Every recipient must be a linked student (data-model.md ScheduledMessageRecipient.student_id). */
const adminOfRecipients = async (studentIds: string[]) => {
  await requireRole('admin')
  return requireAdminOfAll(studentIds)
}

/**
 * "Send now" goes out at once, not at the next 5-minute run (FR-002): the dispatcher runs for these
 * students after the response. It is idempotent (FR-004), so the cron run can't send it twice, and
 * availability (FR-003) still holds a non-urgent message for a busy student. If this run fails, the
 * cron run delivers it.
 */
function deliverNow(studentIds: string[]) {
  after(() =>
    dispatch(new Date(), { push: webPushSender, email: resendSender }, { userIds: studentIds }),
  )
}

/** Send now or schedule (US3 scenarios 1–5). message_time_past, lesson_not_found. */
export const scheduleMessage = action(scheduleMessageSchema, async (input) => {
  const me = await adminOfRecipients(input.studentIds)
  const message = await messages.scheduleMessage(me.id, input, new Date())
  if (input.when.mode === 'now') deliverNow(input.studentIds)
  return message
})

/** Edit until sent (FR-006). message_not_found, message_already_sent. */
export const updateMessage = action(updateMessageSchema, async (input) => {
  const me = await adminOfRecipients(input.studentIds)
  const message = await messages.updateMessage(me.id, input, new Date())
  if (input.when.mode === 'now') deliverNow(input.studentIds)
  return message
})

/** Cancel send (FR-006). message_not_found, message_already_sent. */
export const cancelMessage = action(messageIdSchema, async (input) =>
  messages.cancelMessage((await requireRole('admin')).id, input),
)
