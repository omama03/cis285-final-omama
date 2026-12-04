import { setBudgetInput } from './set-budget.input'

// FR2: anything that is not a non-negative integer in cents (or null to
// clear) must be rejected before the mutation touches the database.
describe('setBudget input validation', () => {
  it.each([
    ['negative budget', -500],
    ['fractional budget', 12.5],
    ['budget over the 999,999,999 cents cap', 1_000_000_000],
    ['string instead of number', '400'],
    ['NaN', Number.NaN],
    ['missing budget', undefined],
  ])('rejects a %s', (_label, bad) => {
    expect(() => setBudgetInput.parse({ groupId: 'final-demo', budget: bad })).toThrow()
  })

  it('accepts a non-negative integer budget in cents', () => {
    expect(() => setBudgetInput.parse({ groupId: 'final-demo', budget: 40000 })).not.toThrow()
    expect(() =>
      setBudgetInput.parse({ groupId: 'final-demo', budget: 0, participantId: 'p1' }),
    ).not.toThrow()
  })

  it('accepts null to clear the budget', () => {
    expect(setBudgetInput.parse({ groupId: 'final-demo', budget: null }).budget).toBeNull()
  })

  it('rejects an empty group id', () => {
    expect(() => setBudgetInput.parse({ groupId: '', budget: 1000 })).toThrow()
  })
})
