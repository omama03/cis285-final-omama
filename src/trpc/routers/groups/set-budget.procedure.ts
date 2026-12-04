import { setGroupBudget } from '@/lib/api'
import { baseProcedure } from '@/trpc/init'
import { setBudgetInput } from './set-budget.input'

// The budget is stored in cents like every other money field, and the client
// is expected to do the cents conversion. Null clears the budget. The zod
// input lives in set-budget.input.ts so its rules can be unit-tested without
// pulling in the database layer.
export const setBudgetProcedure = baseProcedure
  .input(setBudgetInput)
  .mutation(async ({ input: { groupId, budget, participantId } }) => {
    await setGroupBudget(groupId, budget, participantId)
  })
