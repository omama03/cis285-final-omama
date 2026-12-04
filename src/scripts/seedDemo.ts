// Seeds the demo group for the CIS 285 final project. Running this again
// recreates the group from scratch, so the stats page always has a few
// expenses dated in the current month and the budget card shows real numbers.
// tsx does not read .env by itself — `next dev` and the prisma CLI do — so the
// script loads it explicitly, or the Postgres connection string comes out empty.
import 'dotenv/config'
import { randomId } from '@/lib/random'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@/generated/prisma/client'

const GROUP_ID = 'final-demo'
// $400.00 cap for this month, in cents like every other money field.
const BUDGET_CENTS = 40000

async function main() {
  const existing = await prisma.group.findUnique({
    where: { id: GROUP_ID },
    select: { id: true },
  })
  if (existing) {
    console.log(`Group ${GROUP_ID} already exists, recreating it.`)
    await prisma.group.delete({ where: { id: GROUP_ID } })
  }

  const group = await prisma.group.create({
    data: {
      id: GROUP_ID,
      name: 'Final demo: weekend together',
      information: 'Demo group for the monthly budget feature.',
      currency: '$',
      currencyCode: 'USD',
      monthlyBudget: BUDGET_CENTS,
      participants: {
        create: [{ id: randomId(), name: 'Omama' }, { id: randomId(), name: 'Sara' }, { id: randomId(), name: 'Nadia' }],
      },
    },
    include: { participants: true },
  })
  const participants = group.participants

  const now = new Date()
  // UTC midnights, so no timezone shifts the expense into another month.
  const firstOfThisMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  const fifteenthOfLastMonth = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth() - 1,
    15,
  )
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())

  type ExpenseSeed = {
    title: string
    amount: number
    expenseDate: number
    paidByIndex: number
    paidForIndexes: number[]
    isReimbursement?: boolean
  }

  const expenseSeeds: ExpenseSeed[] = [
    // Three expenses this month: $173.45 spent of the $400 cap.
    {
      title: 'Groceries for the weekend',
      amount: 5450,
      expenseDate: firstOfThisMonth,
      paidByIndex: 0,
      paidForIndexes: [0, 1, 2],
    },
    {
      title: 'Dinner out',
      amount: 8620,
      expenseDate: today,
      paidByIndex: 1,
      paidForIndexes: [0, 1, 2],
    },
    {
      title: 'Taxi from the station',
      amount: 3275,
      expenseDate: firstOfThisMonth,
      paidByIndex: 2,
      paidForIndexes: [0, 1, 2],
    },
    // A reimbursement: someone paid Sara back, so it does not count against
    // the budget.
    {
      title: 'Sara paid back for dinner',
      amount: 3000,
      expenseDate: today,
      paidByIndex: 1,
      paidForIndexes: [0],
      isReimbursement: true,
    },
    // Last month: before the budget window, so it does not count either.
    {
      title: 'Movie night (last month)',
      amount: 12000,
      expenseDate: fifteenthOfLastMonth,
      paidByIndex: 0,
      paidForIndexes: [0, 1, 2],
    },
  ]

  const expenses: Prisma.ExpenseCreateInput[] = expenseSeeds.map((seed) => ({
    id: randomId(),
    group: { connect: { id: GROUP_ID } },
    title: seed.title,
    amount: seed.amount,
    expenseDate: new Date(seed.expenseDate),
    isReimbursement: seed.isReimbursement ?? false,
    paidBy: { connect: { id: participants[seed.paidByIndex].id } },
    paidFor: {
      create: seed.paidForIndexes.map((index) => ({
        participantId: participants[index].id,
      })),
    },
  }))

  for (const expense of expenses) {
    await prisma.expense.create({ data: expense })
  }

  console.log(
    `Seeded group ${GROUP_ID}: ${participants.length} participants, ` +
      `${expenses.length} expenses, monthly budget $${BUDGET_CENTS / 100}. ` +
      `Open /groups/${GROUP_ID}/stats to see the budget card.`,
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
