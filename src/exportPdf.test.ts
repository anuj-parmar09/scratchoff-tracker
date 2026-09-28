import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { ScratchOffBook } from './book.ts'
import { PDF_HEAD, isoDate, pdfBody, pdfFoot } from './exportPdf.ts'

const books: ScratchOffBook[] = [
  {
    id: '1234-567',
    gameName: 'Lucky 7s',
    gameNumber: '1234',
    ticketPrice: 5,
    bookNumber: '567',
    startingTicketNumber: 5,
    currentTicketNumber: 30,
  },
  {
    id: '2210-0042',
    gameName: 'Cash Blast',
    gameNumber: '2210',
    ticketPrice: 20,
    bookNumber: '0042',
    startingTicketNumber: 12,
    currentTicketNumber: null,
  },
]

test('pdfBody has one row per book matching the header', () => {
  assert.deepEqual(pdfBody(books), [
    ['Lucky 7s', '1234', '567', '$5', '5', '30', '25', '$125'],
    ['Cash Blast', '2210', '0042', '$20', '12', '', '0', '$0'],
  ])
  assert.equal(pdfBody(books)[0].length, PDF_HEAD.length)
})

test('pdfFoot sums tickets sold and revenue', () => {
  assert.deepEqual(pdfFoot(books), ['Total', '', '', '', '', '', '25', '$125'])
  assert.equal(pdfFoot(books).length, PDF_HEAD.length)
})

test('isoDate pads month and day', () => {
  assert.equal(isoDate(new Date(2026, 0, 5)), '2026-01-05')
})
