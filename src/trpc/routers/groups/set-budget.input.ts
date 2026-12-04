// The zod input for the setBudget mutation, kept in its own module so the
// validation rules can be unit-tested without pulling in the database layer.
// The budget is stored in cents like every other money field; the client does
// the cents conversion, and null clears the budget. The max keeps the cents
// value below Prisma's 32-bit integer range ($9,999,999.99).
import { z } from 'zod'

export const setBudgetInput = z.object({
  groupId: z.string().min(1),
  budget: z.number().int().min(0).max(999_999_999).nullable(),
  participantId: z.string().optional(),
})

export type SetBudgetInput = z.infer<typeof setBudgetInput>
