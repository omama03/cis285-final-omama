-- Budget cap for the group's spending in the current calendar month, stored
-- in cents like every other money column. Nullable: a group without a budget
-- keeps working exactly as before the feature.
ALTER TABLE "Group" ADD COLUMN "monthlyBudget" INTEGER;
