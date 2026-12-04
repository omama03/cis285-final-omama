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

## Review of the plan by a second AI session

I gave the finished feature plan (docs/final/feature-plan.md) to a second AI
session in a fresh chat and asked it to grade it like a marker would and list
concrete issues. Its main findings and what I did about them:

- The plan's §2 said the budget card is only shown when a budget exists, while
  §4 described the "no budget" state I actually shipped. Fixed: §2 now matches
  the real behavior (card always rendered; the "no budget" state is the entry
  point for the first budget).
- It flagged a possible division-by-zero for a zero budget and missing tests
  around it. Already covered: `budget.ts` guards `percentUsed` for budget = 0
  and `budget.test.ts` has a dedicated "handles a zero budget" case.
- It worried the mutation input had no `participantId`, so the activity row
  would miss who changed the budget. The actual `set-budget.procedure.ts` takes
  an optional `participantId` and forwards it to `logActivity`; the plan's §4
  now says so.
- It asked how the activity feed renders a budget change. `UPDATE_GROUP` shows
  a generic "group settings modified" message in the feed with no data payload
  needed — verified in `activity-item.tsx`.
- It asked how other locales handle the new strings: `messages/en-US.json` is
  deep-merged under every other locale in `src/i18n/request.ts`, so the 36
  other translation files fall back to English for the new keys automatically.
- Its most useful new point: "current month" runs on the server's UTC calendar
  and the client's timezone is never sent, so near a month boundary the card
  can reset a few hours before a viewer's local month does. I added this to
  the plan as a known follow-up instead of fixing it (the server never knows
  the viewer's timezone for sure; every group member would need to agree on
  one timezone).
- It also pointed out that FR2's zod rejection was only verified statically,
  by reading the schema, not at runtime. I extracted the mutation's zod schema
  into its own module (`set-budget.input.ts`) and added unit tests in
  `set-budget.input.test.ts` that parse -500, 12.5, "400", an over-max value,
  `undefined` and an empty group id to make sure the runtime check really
  rejects them (and that 40000, 0 and null are accepted).

Every change above was re-run through `npm test`, `npm run check-types` and
`npm run lint` before committing.
