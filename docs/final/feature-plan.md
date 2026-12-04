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

The whole system is drawn in `design/final/architecture.puml`, a component
diagram of how a browser request reaches PostgreSQL: the browser runs the
React client components, which call tRPC procedures in `src/trpc/routers/`;
each procedure validates its input with zod and calls the data-layer
functions in `src/lib/api.ts`, which use the shared Prisma client from
`src/lib/prisma.ts` to talk to the `PostgreSQL 17` database. The F3 pieces —
the `set-budget.procedure.ts` endpoint and the `budget.ts` helper — sit in
the same server block next to the code they copy, which is why the diagram
labels them.

`design/final/data-model.puml` is the class view of `prisma/schema.prisma`:
every model (Group, Participant, Expense, ExpensePaidFor, Category,
ExpenseDocument, RecurringExpenseLink, Activity), every enum (SplitMode,
RecurrenceRule, ActivityType) and the relationships between them, with the
one F3 addition called out — the nullable `monthlyBudget` column on Group.
Keeping the diagram complete matters because the budget feature reads the
Group row it extends and writes the Activity rows the feed already renders.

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
  next to the existing totals cards, rendered for every group once the
  overview query has loaded: with a budget it shows the spent/remaining bar,
  without one it shows a short "no budget" line — and that state carries the
  same "Edit budget" flow (dialog with amount input), which is how a group
  without a budget ever gets one.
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
- Given a client sends `budget: -500`, a non-integer, another type, `undefined`,
  or a value over the 999,999,999 cents cap, when the `setBudget` mutation
  runs, then zod rejects it and nothing is written or logged. A zero budget is
  valid and means "spend nothing" (any spending marks the card over budget).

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

**Known limitation — "month" is the server's UTC calendar.** The server never
receives the viewer's timezone, so `getSpendingInMonth` keys expenses by their
UTC date (the same rule the existing `getMonthlyCategorySpending` uses).
Near a month boundary the card can reset to a new month a few hours before
(or after) the viewer's local calendar does. Fixing it properly would mean the
group agrees on one timezone or the client sends its offset with every request,
so it is left as a follow-up rather than guessed at in this version.

## 4. Design details

**Migration.** `20261202000000_add_group_monthly_budget`, a single
`ALTER TABLE "Group" ADD COLUMN "monthlyBudget" INTEGER;`. Nullable, so every
existing group keeps working exactly as before and no data is backfilled.

**tRPC.** Two procedures carry the data:

- `groups.setBudget` — `baseProcedure.input(setBudgetInput).mutation(...)` calling
  `setGroupBudget`. The zod input (extracted into
  `set-budget.input.ts` so it can be unit-tested on its own) accepts
  `groupId` (min 1 char), `budget: z.number().int().min(0).max(999_999_999).nullable()`
  and an optional `participantId` that is forwarded to the activity row so the
  feed can attribute the change. The `.max(999_999_999)` cap keeps the cents
  value inside Prisma's 32-bit integer range (that is $9,999,999.99); larger
  amounts are rejected by the same validation, at both the client form and the
  mutation.
- `groups.stats.overview` (existing) — response gains `monthlyBudget`,
  `currentMonthSpending` and `budgetStatus` (output of `computeBudgetStatus`).

**UI.** The stats page (`stats/page.client.tsx`) already reads the active
participant with `useActiveUser` and renders a row of cards. The budget card
slots into that row: no budget → the card shows a short "no budget" line with
the same "Edit budget" button (that dialog is the entry point that makes FR1
possible on a group that has never had a budget); with budget →
spent/remaining bar. The dialog uses the same shadcn/ui dialog style the rest
of the app uses.

**Sequence diagram.**See `design/final/sequence.puml`: open stats → `overview`
query → compute budget status → set budget mutation (`setBudget` →
`setGroupBudget` → Prisma update + activity row) → query invalidated and
refetched → card re-renders.

## 5. Test results

Commands run on the feature branch before merging: `npm test`,
`npm run check-types`, `npm run lint`.

Full suite: `npm test` — 46 test suites, 542 tests, all passing. Jest runs in
two timezone projects (Los Angeles and Auckland, set up by the starter so
date math is timezone-independent), so every test executes twice.

| Requirement | Test | Result |
|---|---|---|
| FR1 set a budget | `budget.test.ts` — “shows remaining budget while under the cap” ($400 cap, $250.50 spent → remaining $149.50); “returns null when the group has no budget”. UI: the demo seed sets `monthlyBudget = 40000` on `final-demo` and the card renders from `budgetStatus` | pass |
| FR2 reject invalid budgets | runtime zod tests in `set-budget.input.test.ts` — the mutation's own input schema parses -500, 12.5, an over-cap value, `"400"`, `NaN` and a missing budget and each throws; 40000, 0 (`participantId` included) and null are accepted the same way. Nothing reaches the data layer on a rejection | pass |
| FR3 show this month against the cap | same two status tests above plus “flags over-budget months and keeps remaining as a negative number” (over → `isOver` true, remaining −3000); UI renders the red over-budget state from that flag | pass |
| FR4 ignore reimbursements and other months | `budget.test.ts` — “skips reimbursements”, “sums only expenses dated in the given month”, “returns 0 when there are no expenses this month”; `currentMonthSpending` is computed from unfiltered group expenses, so the stats date range cannot change it | pass |
| NFR1 follow existing patterns | budget math in a pure `src/lib/budget.ts`; data access via `src/lib/api.ts`; procedure under `src/trpc/routers/groups/` with its zod input in `set-budget.input.ts`; strings in `messages/en-US.json`; card built on the shadcn/ui components the stats page already uses | done |
| NFR2 testable without the UI | 7 Jest tests in `budget.test.ts` plus 9 runtime zod tests in `set-budget.input.test.ts` — 16 tests total (32 executions across the two timezone projects), no database needed | pass |

