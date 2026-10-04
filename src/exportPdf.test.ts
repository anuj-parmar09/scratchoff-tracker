import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { ScratchOffBook } from './book.ts'
import { PDF_HEAD, formatDateTime, isoDate, pdfBody, pdfFileName, pdfFoot } from './exportPdf.ts'

const books: ScratchOffBook[] = [
  {
    id: 1,
    gameName: 'Lucky 7s',
    gameNumber: '1234',
    ticketPrice: 5,
    bookNumber: '567',
    bookSize: 150,
    startingTicketNumber: 5,
    currentTicketNumber: 30,
    endedBooks: [],
  },
  {
    id: 7,
    gameName: 'Cash Blast',
    gameNumber: '2210',
    ticketPrice: 20,
    bookNumber: '0042',
    bookSize: 50,
    startingTicketNumber: 12,
    currentTicketNumber: null,
    endedBooks: [],
  },
]

test('the first column is the slot', () => {
  assert.equal(PDF_HEAD[0], 'Slot')
})

test('pdfBody has one row per book matching the header', () => {
  assert.deepEqual(pdfBody(books), [
    ['1', 'Lucky 7s', '1234', '567', '$5', '5', '30', '25', '$125'],
    ['7', 'Cash Blast', '2210', '0042', '$20', '12', '', '0', '$0'],
  ])
  assert.equal(pdfBody(books)[0].length, PDF_HEAD.length)
})

test('pdfFoot sums tickets sold and revenue', () => {
  assert.deepEqual(pdfFoot(books), ['Total', '', '', '', '', '', '', '25', '$125'])
  assert.equal(pdfFoot(books).length, PDF_HEAD.length)
})

test('isoDate pads month and day', () => {
  assert.equal(isoDate(new Date(2026, 0, 5)), '2026-01-05')
})

test('pdfBody notes books that ended this shift', () => {
  const replaced = {
    ...books[0],
    bookNumber: '569',
    startingTicketNumber: 1,
    currentTicketNumber: 12,
    endedBooks: [
      { bookNumber: '567', sold: 146 },
      { bookNumber: '568', sold: 150 },
    ],
  }
  assert.deepEqual(pdfBody([replaced])[0].slice(3, 9), [
    '569 (+146 from 567, +150 from 568)',
    '$5',
    '1',
    '12',
    '307',
    '$1,535',
  ])
})

test('formatDateTime shows the date and time', () => {
  assert.equal(formatDateTime(new Date(2026, 9, 3, 22, 15)), 'Oct 3, 2026, 10:15 PM')
  assert.equal(formatDateTime(new Date(2026, 0, 5, 7, 5)), 'Jan 5, 2026, 7:05 AM')
})

test('pdfFileName uses the label, date, and time', () => {
  assert.equal(pdfFileName('Taylor Ave shift', new Date(2026, 9, 3, 22, 15)), 'taylor-ave-shift-2026-10-03-2215.pdf')
  assert.equal(pdfFileName("  Bel Air's #2 ", new Date(2026, 0, 5, 7, 5)), 'bel-air-s-2-2026-01-05-0705.pdf')
})
