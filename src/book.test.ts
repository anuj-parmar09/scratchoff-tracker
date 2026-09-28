import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bookTotal,
  formatDollars,
  ticketsSold,
  totals,
  validateCurrent,
  validateNewBook,
  type ScratchOffBook,
} from './book.ts'

function book(overrides: Partial<ScratchOffBook> = {}): ScratchOffBook {
  return {
    id: '1234-567',
    gameName: 'Lucky 7s',
    gameNumber: '1234',
    ticketPrice: 5,
    bookNumber: '567',
    startingTicketNumber: 5,
    currentTicketNumber: 30,
    ...overrides,
  }
}

const input = {
  gameName: 'Cash Blast',
  gameNumber: '2001',
  ticketPrice: 10 as const,
  bookNumber: '0042',
  startingTicketNumber: '0',
}

test('ticketsSold counts up from the starting number', () => {
  assert.equal(ticketsSold(book()), 25)
  assert.equal(ticketsSold(book({ startingTicketNumber: 0, currentTicketNumber: 0 })), 0)
})

test('ticketsSold is zero while the current ticket is empty', () => {
  assert.equal(ticketsSold(book({ currentTicketNumber: null })), 0)
  assert.equal(bookTotal(book({ currentTicketNumber: null })), 0)
})

test('bookTotal multiplies tickets sold by price', () => {
  assert.equal(bookTotal(book()), 125)
  assert.equal(bookTotal(book({ ticketPrice: 50, startingTicketNumber: 0, currentTicketNumber: 3 })), 150)
})

test('totals sums all books', () => {
  const books = [
    book(),
    book({ id: 'b', ticketPrice: 1, startingTicketNumber: 0, currentTicketNumber: 10 }),
  ]
  assert.deepEqual(totals(books), { ticketsSold: 35, revenue: 135 })
})

test('totals of no books is zero', () => {
  assert.deepEqual(totals([]), { ticketsSold: 0, revenue: 0 })
})

test('formatDollars formats whole dollars with separators', () => {
  assert.equal(formatDollars(0), '$0')
  assert.equal(formatDollars(12345), '$12,345')
})

test('validateNewBook accepts valid input', () => {
  assert.equal(validateNewBook(input, [book()]), null)
})

test('validateNewBook requires text fields', () => {
  for (const field of ['gameName', 'gameNumber', 'bookNumber'] as const) {
    assert.match(validateNewBook({ ...input, [field]: '' }, [])!, /Fill in/)
  }
})

test('validateNewBook rejects bad starting numbers', () => {
  for (const start of ['', '-1', '2.5', 'abc']) {
    assert.match(validateNewBook({ ...input, startingTicketNumber: start }, [])!, /whole number/)
  }
})

test('validateNewBook rejects duplicate game and book', () => {
  const error = validateNewBook({ ...input, gameNumber: '1234', bookNumber: '567' }, [book()])
  assert.equal(error, 'Game 1234, book 567 is already in the list.')
})

test('validateNewBook allows same book number in a different game', () => {
  assert.equal(validateNewBook({ ...input, gameNumber: '9999', bookNumber: '567' }, [book()]), null)
})

test('validateCurrent accepts values at or above start', () => {
  assert.equal(validateCurrent(book(), '5'), null)
  assert.equal(validateCurrent(book(), '30'), null)
  assert.equal(validateCurrent(book(), ' 12 '), null)
})

test('validateCurrent rejects values below start', () => {
  assert.equal(validateCurrent(book(), '4'), 'Current ticket must be 5 or higher.')
})

test('validateCurrent rejects non-whole numbers', () => {
  for (const value of ['', '  ', '-3', '7.5', 'x']) {
    assert.equal(validateCurrent(book(), value), 'Enter a whole number.')
  }
})
