import { setGroupBudget } from '@/lib/api'
import { baseProcedure } from '@/trpc/init'
import { z } from 'zod'

// The budget is stored in cents like every other money field, and the client
// is expected to do the cents conversion. Null clears the budget.
export const setBudgetProcedure = baseProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      budget: z.number().int().min(0).max(999_999_999).nullable(),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ input: { groupId, budget, participantId } }) => {
    await setGroupBudget(groupId, budget, participantId)
  })
