// PURE UNIT SPEC — A REFUSED TRIP IS SAID, NOT "SAILING" (2026-12-06 phone review, docs/design/review-2026-12-06/phone.md finding 1).
// cmd.issue_lines answers ok once every line is QUEUED, then runs what she can at once (cmd.advance) and serves each line's status: Buy &
// sell at the quay bought the cargo, the SAIL after it was refused (E_LAND) and the rest cancelled, and the toast still said "Sailing to
// Sale · Profit +201 (est.)". The store now reads the served statuses (refusalOfIssued), and the toast says the refusal (doneWords).

import { test, expect } from '@playwright/test'
import { refusalOfIssued } from '../src/domain/order'
import { doneWords } from '../src/features/command/buysell/tradeDone'
import { setLocale, t } from '../src/lib/i18n'
import type { QueuedOrder } from '../src/lib/rpc'

const row = (o: Partial<QueuedOrder> & Pick<QueuedOrder, 'id' | 'seq' | 'text' | 'status'>): QueuedOrder => ({
  verb: o.text.split(' ')[0],
  error_code: null,
  error_message: null,
  figures: null,
  result: null,
  ...o,
})

const land = 'Gaivota: the course touches land near 33.00°, -9.25° (segment 2). The rest was cancelled.'

test('a line run at once and refused is the press refused; a queue that only waits is not', () => {
  // the review's case: BUY done at the quay, SAIL refused, SELL cancelled
  const answer = {
    orders: [
      { id: 'b', seq: 1, status: 'done', text: 'BUY almonds 187', error_code: null, error_message: null },
      { id: 's', seq: 2, status: 'failed', text: 'SAIL SAL', error_code: 'E_LAND', error_message: land },
      { id: 'x', seq: 3, status: 'cancelled', text: 'SELL almonds ALL', error_code: null, error_message: null },
    ],
    queue: [],
  }
  const r = refusalOfIssued(answer)
  expect(r?.code).toBe('E_LAND')
  expect(r?.sentence).toBe(land)
  expect(r?.source).toBe('server')
  // the served queue's own row, with its figures, when it still holds the refused line
  const withRow = refusalOfIssued({
    ...answer,
    queue: [row({ id: 's', seq: 2, text: 'SAIL SAL', status: 'failed', error_code: 'E_LAND', error_message: land, figures: { have: 1, need: 2, unit: 'days' } })],
  })
  expect(withRow?.figures).toEqual({ have: 1, need: 2, unit: 'days' })
  // queued and waiting (she is at sea), or all done: nothing refused
  expect(
    refusalOfIssued({
      orders: [
        { id: 's', seq: 1, status: 'pending', text: 'SAIL SAL', error_code: null, error_message: null },
        { id: 'x', seq: 2, status: 'pending', text: 'SELL almonds ALL', error_code: null, error_message: null },
      ],
    }),
  ).toBeNull()
  expect(refusalOfIssued({ orders: [{ id: 'b', seq: 1, status: 'done', text: 'BUY almonds 10', error_code: null, error_message: null }] })).toBeNull()
  expect(refusalOfIssued({})).toBeNull()
})

test('the toast never says Sailing for a trip the server refused, and says whether the cargo stands', () => {
  setLocale('en')
  const city = (c: string) => (c === 'SAL' ? 'Sale' : c)
  const sent = doneWords(t, { side: 'buy', units: 187, good: 'Almonds', total: -18588, sailTo: 'SAL', profit: 201 }, city)
  expect(sent).toContain('Sailing to Sale')
  expect(sent).toContain('Profit +201')
  const kept = doneWords(t, { side: 'buy', units: 0, good: 'Almonds', total: null, sailTo: 'SAL', refused: { kept: true } }, city)
  expect(kept).toBe("Can't sail to Sale · Cargo kept")
  expect(kept).not.toMatch(/Sailing|Profit/)
  expect(doneWords(t, { side: 'sell', units: 0, good: 'Almonds', total: null, sailTo: 'SAL', refused: { kept: false } }, city)).toBe("Can't sail to Sale")
})
