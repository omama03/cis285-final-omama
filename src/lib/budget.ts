export type BudgetExpense = {
  amount: number
  expenseDate: Date
  isReimbursement: boolean
}

export type BudgetStatus = {
  budget: number
  spent: number
  remaining: number
  percentUsed: number
  isOver: boolean
}

/**
 * Total amount spent in the calendar month that `now` falls in. Reimbursements
 * don't count (they don't make the group poorer, someone just paid someone
 * back), matching how the rest of the stats are computed. Months are compared
 * by UTC month key, same as `getMonthlyCategorySpending`.
 */
export function getSpendingInMonth(
  expenses: BudgetExpense[],
  now: Date = new Date(),
): number {
  const nowKey = getMonthKey(now.getUTCFullYear(), now.getUTCMonth())
  return expenses
    .filter(
      (expense) =>
        !expense.isReimbursement &&
        getMonthKey(
          expense.expenseDate.getUTCFullYear(),
          expense.expenseDate.getUTCMonth(),
        ) === nowKey,
    )
    .reduce((total, expense) => total + expense.amount, 0)
}

/**
 * Compares this month's spending with the group's budget.
 * Returns null when the group has no budget set, so the UI can hide the card.
 */
export function computeBudgetStatus(
  budget: number | null | undefined,
  spent: number,
): BudgetStatus | null {
  if (budget === null || budget === undefined) return null

  const remaining = budget - spent

  // A zero budget means "spend nothing this month": any spending is over, no
  // spending means 0% used.
  const percentUsed =
    budget > 0
      ? Math.round((spent / budget) * 100)
      : spent > 0
        ? 100
        : 0
  return {
    budget,
    spent,
    remaining,
    percentUsed,
    isOver: spent > budget,
  }
}

function getMonthKey(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}`
}
