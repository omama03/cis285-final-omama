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
