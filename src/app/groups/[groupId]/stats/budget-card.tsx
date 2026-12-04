'use client'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { BudgetStatus } from '@/lib/budget'
import { Currency } from '@/lib/currency'
import { cn, formatCurrency } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { useLocale, useTranslations } from 'next-intl'
import { FormEvent, useState } from 'react'

type Props = {
  groupId: string
  participantId?: string
  // Undefined = the overview query has not answered yet (show a skeleton),
  // null = the group simply has no budget set.
  budgetStatus?: BudgetStatus | null
  currency?: Currency
}

export function BudgetCard({ groupId, participantId, budgetStatus, currency }: Props) {
  const t = useTranslations('Stats.Budget')
  const [editing, setEditing] = useState(false)

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {budgetStatus === undefined || !currency ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-2 w-full" />
          </div>
        ) : budgetStatus === null ? (
          <div className="flex flex-col items-start gap-3">
            <div className="text-sm text-muted-foreground">{t('noBudget')}</div>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              {t('edit')}
            </Button>
          </div>
        ) : (
          <BudgetSummary
            status={budgetStatus}
            currency={currency}
            onEdit={() => setEditing(true)}
          />
        )}
      </CardContent>
      {editing && currency && (
        <BudgetDialog
          groupId={groupId}
          participantId={participantId}
          currency={currency}
          initialCents={budgetStatus?.budget ?? null}
          onClose={() => setEditing(false)}
        />
      )}
    </Card>
  )
}

function BudgetSummary({
  status,
  currency,
  onEdit,
}: {
  status: BudgetStatus
  currency: Currency
  onEdit: () => void
}) {
  const t = useTranslations('Stats.Budget')
  const locale = useLocale()

  return (
    <div className="flex flex-col gap-3">
      <div className="text-lg">
        {t('spent', {
          spent: formatCurrency(currency, status.spent, locale),
          budget: formatCurrency(currency, status.budget, locale),
        })}
      </div>
      <div className="h-2 w-full overflow-hidden rounded bg-muted">
        <div
          className={cn('h-full rounded', status.isOver ? 'bg-destructive' : 'bg-primary')}
          style={{ width: `${Math.min(status.percentUsed, 100)}%` }}
        />
      </div>
      <div
        className={cn(
          'text-sm',
          status.isOver ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        {status.isOver
          ? t('over', {
              amount: formatCurrency(currency, -status.remaining, locale),
            })
          : t('remaining', {
              amount: formatCurrency(currency, status.remaining, locale),
            })}
      </div>
      <div>
        <Button variant="outline" size="sm" onClick={onEdit}>
          {t('edit')}
        </Button>
      </div>
    </div>
  )
}

/**
 * Small dialog to set or clear the budget. The input is in the currency's
 * main unit (dollars for USD) and is converted to cents on save, mirroring
 * how expense amounts are entered elsewhere in the app. An empty input
 * clears the budget.
 */
function BudgetDialog({
  groupId,
  participantId,
  currency,
  initialCents,
  onClose,
}: {
  groupId: string
  participantId?: string
  currency: Currency
  initialCents: number | null
  onClose: () => void
}) {
  const t = useTranslations('Stats.Budget')
  const utils = trpc.useUtils()
  const { mutateAsync: setBudget, isPending } =
    trpc.groups.setBudget.useMutation()

  const [value, setValue] = useState(() =>
    initialCents === null ? '' : String(initialCents / 10 ** currency.decimal_digits),
  )

  const trimmed = value.trim()
  const isValid =
    trimmed === '' ||
    new RegExp(`^\\d+(\\.\\d{1,${currency.decimal_digits}})?$`).test(trimmed)

  async function save() {
    const budget =
      trimmed === ''
        ? null
        : Math.round(Number(trimmed) * 10 ** currency.decimal_digits)
    await setBudget({ groupId, budget, participantId })
    // The overview query feeds this card, so refetch the group's data.
    await utils.groups.invalidate()
    onClose()
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (isValid) void save()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t('editTitle')}</DialogTitle>
          <DialogDescription>{t('editDescription')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit}>
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            inputMode="decimal"
            placeholder="0"
          />
          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={!isValid || isPending}>
              {t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
