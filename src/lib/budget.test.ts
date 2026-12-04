import { computeBudgetStatus, getSpendingInMonth, BudgetExpense } from './budget'

function expense(
  date: string,
  amount: number,
  isReimbursement = false,
): BudgetExpense {
  return { amount, expenseDate: new Date(date), isReimbursement }
}

describe('getSpendingInMonth', () => {
  it('sums only expenses dated in the given month', () => {
    const spent = getSpendingInMonth(
      [
        expense('2026-06-01T00:00:00.000Z', 1000),
        expense('2026-06-20T00:00:00.000Z', 2500),
        expense('2026-07-01T00:00:00.000Z', 9999), // next month, ignored
        expense('2026-05-31T00:00:00.000Z', 4), // last month, ignored
      ],
      new Date('2026-06-15T12:00:00.000Z'),
    )

    expect(spent).toBe(3500)
  })

  it('skips reimbursements', () => {
    const spent = getSpendingInMonth(
      [
        expense('2026-06-02T00:00:00.000Z', 1200),
        expense('2026-06-03T00:00:00.000Z', 1200, true),
      ],
      new Date('2026-06-10T00:00:00.000Z'),
    )

    expect(spent).toBe(1200)
  })

  it('returns 0 when there are no expenses this month', () => {
    const spent = getSpendingInMonth(
      [expense('2025-01-01T00:00:00.000Z', 5000)],
      new Date('2026-06-10T00:00:00.000Z'),
    )

    expect(spent).toBe(0)
  })
})

describe('computeBudgetStatus', () => {
  it('shows remaining budget while under the cap', () => {
    // 40000 cents = $400, spent 25050: a quarter of it still to go.
    expect(computeBudgetStatus(40000, 25050)).toEqual({
      budget: 40000,
      spent: 25050,
      remaining: 14950,
      percentUsed: 63,
      isOver: false,
    })
  })

  it('flags over-budget months and keeps remaining as a negative number', () => {
    expect(computeBudgetStatus(20000, 23000)).toEqual({
      budget: 20000,
      spent: 23000,
      remaining: -3000,
      percentUsed: 115,
      isOver: true,
    })
  })

  it('returns null when the group has no budget', () => {
    expect(computeBudgetStatus(null, 12345)).toBeNull()
    expect(computeBudgetStatus(undefined, 12345)).toBeNull()
  })

  it('handles a zero budget', () => {
    const status = computeBudgetStatus(0, 500)
    expect(status?.isOver).toBe(true)
    expect(status?.percentUsed).toBe(100)

    expect(computeBudgetStatus(0, 0)).toEqual({
      budget: 0,
      spent: 0,
      remaining: 0,
      percentUsed: 0,
      isOver: false,
    })
  })
})
