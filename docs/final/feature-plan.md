# Final project: monthly budget per group

Feature: **F3 — Monthly budget** (option 3).

Group members set a spending cap for the current month on a group. The stats
page shows a "Monthly budget" card with how much has been spent this month,
what is left, and a red highlight once the group goes over the cap. Setting a
zero budget or clearing the budget is allowed; not every group needs one.

Name: Omama Abedaljawad. Codespace-built repo: `cis285-final-omama`.

## 1. Existing system and request trace

Spliit is a Next.js 16 app (React 19) that talks to the database through three
layers: a tRPC API, typed data-layer functions, and Prisma on PostgreSQL.

How a group member adds an expense today, file by file:

1. The browser loads `/groups/<groupId>/expenses/create`. That route's server
   page is `src/app/groups/[groupId]/expenses/create/page.tsx`, which renders
   the `'use client'` form `create-expense-form.tsx -> expense-form.tsx` in
   `src/app/groups/[groupId]/expenses/`.
2. When the user hits save, `expense-form.tsx` calls
   `trpc.groups.expenses.create.mutate({ groupId, expenseFormValues, ... })`.
3. The call hits the procedure
   `src/trpc/routers/groups/expenses/create.procedure.ts`, which validates the
   input with zod: `groupId: z.string().min(1)` and the whole expense payload
   against `expenseFormSchema` from `src/lib/schemas.ts`. A bad input is
   rejected before any database work happens.
4. The procedure calls `createExpense(...)` in `src/lib/api.ts`. That function
   re-checks that the participants the expense was split for actually belong
   to the group, then writes it with the shared Prisma client from
   `src/lib/prisma.ts` (`PostgreSQL 17` behind the `@prisma/adapter-pg`
   driver adapter).
5. `createExpense` also writes an `Activity` row (`ActivityType.CREATE_EXPENSE`)
   so the group's activity feed shows what just happened.
6. Prisma turns this into SQL against the `participant`, `expense`,
   `expense_paid_for`, `category` and `activity` tables described in
   `prisma/schema.prisma`, and the new expense id is returned to
   `create.procedure.ts`, which returns `{ expenseId }` to the form, which
   navigates back to the expenses list.

Everything the feature touches lives inside these same layers, which is what
makes the pattern easy to copy.

## 2. What the feature changes

**Database** — one nullable integer column on `Group`:

- `prisma/schema.prisma`: add `monthlyBudget Int?` (cents — every money value
  in Spliit is stored in integer minor units, like `Expense.amount`).
- New migration `prisma/migrations/20261202000000_add_group_monthly_budget/`
  containing one SQL statement (`ALTER TABLE "Group" ADD COLUMN "monthlyBudget" INTEGER;`).
  Existing migrations are never edited, only appended.

**Server**:

- `src/lib/api.ts`: new `setGroupBudget(groupId, budget)` — updates the column
  and logs an `UPDATE_GROUP` activity the same way `updateGroup` does.
- `src/trpc/routers/groups/set-budget.procedure.ts` (new file): a `mutation`
  whose zod input accepts `budget: integer >= 0 or null`, wired into
  `groupsRouter` in `src/trpc/routers/groups/index.ts`.
- `src/trpc/routers/groups/stats/overview.procedure.ts`: the overview query
  gains two fields — `monthlyBudget` (straight off the group row) and
  `currentMonthSpending`, computed from the group's expenses that fall in the
  current calendar month (reimbursements excluded, same rule as
  `getTotalGroupSpending` in `src/lib/totals.ts`). The month spending is always
  the current month, independent of the date range the user picked for the
  stats page, because a budget is per-month by definition.

**Shared logic**:

- `src/lib/budget.ts` (new): `computeBudgetStatus(budgetCents, spentCents)` —
  a small pure function returning `null` when there is no budget and otherwise
  `spent`, `remaining`, `percentUsed` and an `isOver` flag. Keeping it pure is
  what makes it unit-testable without a database.
- `src/lib/budget.test.ts`: at least 3 Jest tests (under budget, over budget,
  no budget / zero spending).

**UI**:

- `src/app/groups/[groupId]/stats/` and `page.client.tsx`: a new budget card
  next to the existing totals cards, shown only when the group has a budget,
  with an "Edit budget" flow (dialog with amount input) for the active member.
- `messages/en-US.json`: new `Stats.Budget.*` strings, so the card follows the
  same en-US translation setup as the rest of the page.

## 3. Requirements

### Functional requirements (Given / When / Then)

**FR1 — Set the budget.**
- Given a group without a budget, when an active member enters a non-negative
  amount (e.g. $400.00 → 40000 cents) and saves, then the group stores
  `monthlyBudget = 40000` and the stats page shows the card.
- Given `budget: null`, when saved, then the column is cleared and the card
  disappears.

**FR2 — Reject invalid budgets.**
- Given a client sends `budget: -500`, a non-integer, or another type, when the
  `setBudget` mutation runs, then zod rejects it and nothing is written or
  logged.

**FR3 — Show this month against the cap.**
- Given a group with `monthlyBudget = 40000` and, say, $250.50 of
  non-reimbursement expenses dated in the current month, when the stats page
  loads, then the card shows spent 25050, remaining 14950 and a percent of
  the cap.
- Given spending exceeds the cap, then the card highlights over-budget state
  instead of showing a leftover amount.

**FR4 — Ignore reimbursements and other months.**
- Given an expense flagged as reimbursement and one dated last month,
  when the current month spending is computed, then neither is counted.
- Given the user filtered the stats page to last month, the budget card still
  shows the current month.

### Non-functional requirements

- **NFR1 — Follow the existing patterns.** New data access goes through
  `src/lib/api.ts` + the shared Prisma client; new endpoints are tRPC
  procedures with zod inputs; new text goes into `messages/en-US.json`; the
  card reuses the shadcn/ui components the stats page already uses.
- **NFR2 — Testable without the UI.** The budget math lives in a pure
  function covered by Jest; `npm test` and `npm run check-types` must pass.

### Out of scope

- Per-category or per-participant budgets (the existing
  `monthly-spending.ts` / category cards already give per-category numbers).
- Notifications or blocking expenses once the cap is reached — Spliit keeps
  group finances shared between members, not enforced.
- Carrying unused budget into the next month.
- Budget history (only the latest value is stored; the activity feed already
  records when it was changed).

## 4. Design details

**Migration.** `20261202000000_add_group_monthly_budget`, a single
`ALTER TABLE "Group" ADD COLUMN "monthlyBudget" INTEGER;`. Nullable, so every
existing group keeps working exactly as before and no data is backfilled.

**tRPC.** Two procedures carry the data:

- `groups.setBudget` — `baseProcedure.input(z.object({ groupId: z.string().min(1),
  budget: z.number().int().min(0).max(...).nullable() })).mutation(...)` calling
  `setGroupBudget`.
- `groups.stats.overview` (existing) — response gains `monthlyBudget`,
  `currentMonthSpending` and `budgetStatus` (output of `computeBudgetStatus`).

**UI.** The stats page (`stats/page.client.tsx`) already reads the active
participant with `useActiveUser` and renders a row of cards. The budget card
slots into that row: no budget → nothing shown; with budget → spent/remaining
bar; "Edit budget" opens the same dialog style used elsewhere in the app.

**Sequence diagram.**See `design/final/sequence.puml`: open stats → `overview`
query → compute budget status → set budget mutation (`setBudget` →
`setGroupBudget` → Prisma update + activity row) → query invalidated and
refetched → card re-renders.

## 5. Test results

| Requirement | Test | Result |
|---|---|---|
| FR1 set budget | `budget.test.ts` — status for a $400 cap, spending below it | filled in after tests run |

