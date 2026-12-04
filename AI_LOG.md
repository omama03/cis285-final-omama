# AI use log

The project instructions ask for a record of where AI tools helped. Feature
F3 (monthly budget) was implemented with Claude Code in VS Code; below is
everything it wrote or changed. I reviewed, tested, and committed all of it
myself.

- **Plan and design docs** — helped draft `docs/final/feature-plan.md` (the
  request trace through the real code, the feature changes, and the
  requirement list) and the `design/final/` PlantUML diagrams
  (architecture, data model, sequence).
- **Database** — added the nullable `monthlyBudget Int?` cents column in
  `prisma/schema.prisma` and the new migration
  `20261202000000_add_group_monthly_budget` (one `ALTER TABLE` statement;
  no existing migration was edited).
- **Shared logic** — `src/lib/budget.ts`
  (`getSpendingInMonth`, `computeBudgetStatus`) and its Jest tests in
  `src/lib/budget.test.ts` (7 tests, covering under/over budget, zero
  budget, reimbursements, other months, and the no-budget case).
- **API layer** — `setGroupBudget` in `src/lib/api.ts` (update plus an
  `UPDATE_GROUP` activity row), the zod-validated
  `set-budget.procedure.ts` tRPC mutation wired into `groups/index.ts`,
  and the budget fields added to the stats
  `overview.procedure.ts` response.
- **UI** — the new `budget-card.tsx` on the stats page (card, progress bar,
  and "Edit budget" dialog) wired into `stats/page.client.tsx`, plus the
  `Stats.Budget.*` strings in `messages/en-US.json`.
- **Demo seed** — `src/scripts/seedDemo.ts` and the `seed:demo` npm script,
  which (re)creates the `final-demo` group with a $400 budget and a few
  expenses.
- **Verification** — ran `npm test` (all budget tests pass in both timezone
  project runs), `npm run check-types`, and `npm run lint` before merging.

## Key prompts

The main prompts I used, in roughly the order I used them:

1. *"Here is how an expense gets added in this app (page → tRPC → api.ts →
   Prisma). Trace this same path and tell me exactly which files a 'monthly
   budget per group' feature would touch, then draft the feature plan."* —
   produced the request trace in `docs/final/feature-plan.md`.
2. *"Add a nullable `monthlyBudget` integer column in cents on Group, with a
   new migration; never edit an existing migration."* — produced the schema
   field and the `ALTER TABLE` migration.
3. *"Write a pure helper for the budget math and Jest tests for under
   budget, over budget, no budget, reimbursements excluded and other months
   excluded."* — produced `src/lib/budget.ts` and `budget.test.ts`.
4. *"Add a zod-validated tRPC mutation to set or clear the budget, and add
   the budget fields to the stats overview query. Follow the existing
   procedure patterns."* — produced `set-budget.procedure.ts` and the
   overview change.
5. *"Build a budget card for the stats page with a progress bar and an Edit
   budget dialog, only showing it when a budget exists, using the same
   shadcn/ui components as the rest of the page."* — produced
   `budget-card.tsx` and the `messages/en-US.json` strings.
6. *"My seed script fails with P1010 because tsx does not read .env; make it
   work."* — produced the `import 'dotenv/config'` fix.
7. *"Check the plan, diagrams and README against the grading requirements
   line by line."* — produced the list of fixes applied in this final pass.

Every code file above was reviewed and tested by me before committing.
