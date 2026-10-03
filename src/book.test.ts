import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bookTotal,
  formatDollars,
  findBook,
  isSameBook,
  nextFreeSlot,
  rememberGame,
  ticketsSold,
  totals,
  ticketsLeft,
  validateCurrent,
  validateNewBook,
  validateReplacement,
  type ScratchOffBook,
} from './book.ts'

function book(overrides: Partial<ScratchOffBook> = {}): ScratchOffBook {
  return {
    id: 1,
    gameName: 'Lucky 7s',
    gameNumber: '1234',
    ticketPrice: 5,
    bookNumber: '567',
    bookSize: 150,
    startingTicketNumber: 5,
    currentTicketNumber: 30,
    endedBooks: [],
    ...overrides,
  }
}

const input = {
  id: '2',
  gameName: 'Cash Blast',
  gameNumber: '2001',
  ticketPrice: 10 as const,
  bookNumber: '0042',
  bookSize: '150',
  startingTicketNumber: '1',
}

const replacement = { bookNumber: '568', startingTicketNumber: '1', bookSize: '150' }

test('ticketsSold counts up from the starting number', () => {
  assert.equal(ticketsSold(book()), 25)
  assert.equal(ticketsSold(book({ startingTicketNumber: 0, currentTicketNumber: 0 })), 0)
})

test('ticketsSold is zero while the current ticket is empty', () => {
  assert.equal(ticketsSold(book({ currentTicketNumber: null })), 0)
  assert.equal(bookTotal(book({ currentTicketNumber: null })), 0)
})

test('ticketsSold adds tickets from ended books', () => {
  const ended = [
    { bookNumber: '565', sold: 146 },
    { bookNumber: '566', sold: 150 },
  ]
  assert.equal(ticketsSold(book({ endedBooks: ended })), 321)
  assert.equal(ticketsSold(book({ endedBooks: ended, currentTicketNumber: null })), 296)
})

test('ticketsLeft counts from the start through the last ticket', () => {
  assert.equal(ticketsLeft(book()), 146)
  assert.equal(ticketsLeft(book({ startingTicketNumber: 1 })), 150)
  assert.equal(ticketsLeft(book({ startingTicketNumber: 151 })), 0)
})

test('bookTotal multiplies tickets sold by price', () => {
  assert.equal(bookTotal(book()), 125)
  assert.equal(bookTotal(book({ ticketPrice: 50, startingTicketNumber: 0, currentTicketNumber: 3 })), 150)
})

test('totals sums all books', () => {
  const books = [
    book(),
    book({ id: 2, ticketPrice: 1, startingTicketNumber: 0, currentTicketNumber: 10 }),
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

test('nextFreeSlot returns the lowest unused slot', () => {
  assert.equal(nextFreeSlot([]), 1)
  assert.equal(nextFreeSlot([book({ id: 1 }), book({ id: 3 })]), 2)
  assert.equal(nextFreeSlot([book({ id: 2 })]), 1)
})

test('nextFreeSlot returns null when every slot is taken', () => {
  const full = Array.from({ length: 100 }, (_, i) => book({ id: i + 1 }))
  assert.equal(nextFreeSlot(full), null)
  assert.equal(nextFreeSlot(full.slice(0, 99)), 100)
})

test('validateNewBook rejects slots outside 1 to 100', () => {
  for (const id of ['', '0', '101', '-1', '2.5', 'abc']) {
    assert.equal(validateNewBook({ ...input, id }, []), 'Slot must be a whole number from 1 to 100.')
  }
  assert.equal(validateNewBook({ ...input, id: '100' }, []), null)
  assert.equal(validateNewBook({ ...input, id: ' 7 ' }, []), null)
})

test('validateNewBook rejects a slot already in use', () => {
  assert.equal(validateNewBook({ ...input, id: '1' }, [book()]), 'Slot 1 is already used by Lucky 7s.')
})

test('validateNewBook requires text fields', () => {
  for (const field of ['gameName', 'gameNumber', 'bookNumber'] as const) {
    assert.match(validateNewBook({ ...input, [field]: '' }, [])!, /Fill in/)
  }
})

test('validateNewBook rejects a game name that is a barcode', () => {
  for (const gameName of ['78603644602644937767', 'Cash 7860364460264']) {
    assert.equal(validateNewBook({ ...input, gameName }, []), 'Game name looks like a barcode. Type the name of the game.')
  }
  assert.equal(validateNewBook({ ...input, gameName: 'Lucky 7s 100X' }, []), null)
})

test('validateNewBook rejects bad book sizes', () => {
  for (const size of ['', '0', '-1', '2.5', 'abc']) {
    assert.equal(
      validateNewBook({ ...input, bookSize: size }, []),
      'Tickets in book must be a whole number, 1 or higher.',
    )
  }
})

test('validateNewBook rejects starting tickets outside the book', () => {
  for (const start of ['', '0', '-1', '2.5', 'abc', '151']) {
    assert.equal(
      validateNewBook({ ...input, startingTicketNumber: start }, []),
      'Starting ticket must be a whole number from 1 to 150.',
    )
  }
  assert.equal(validateNewBook({ ...input, startingTicketNumber: '150' }, []), null)
})

test('validateNewBook rejects duplicate game and book', () => {
  const error = validateNewBook({ ...input, gameNumber: '1234', bookNumber: '567' }, [book()])
  assert.equal(error, 'Game 1234, book 567 is already in the list.')
})

test('validateNewBook rejects a book that already ended this shift', () => {
  const books = [book({ endedBooks: [{ bookNumber: '0042', sold: 10 }], gameNumber: '2001' })]
  assert.match(validateNewBook(input, books)!, /already in the list/)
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

test('validateCurrent rejects values past the end of the book', () => {
  assert.equal(validateCurrent(book(), '151'), null)
  assert.equal(
    validateCurrent(book(), '152'),
    'Current ticket must be 151 or lower. If this book ran out, use New book.',
  )
  assert.equal(validateCurrent(book({ bookSize: 0 }), '999'), null)
})

test('validateCurrent rejects non-whole numbers', () => {
  for (const value of ['', '  ', '-3', '7.5', 'x']) {
    assert.equal(validateCurrent(book(), value), 'Enter a whole number.')
  }
})

test('validateReplacement accepts a new book of the same game', () => {
  assert.equal(validateReplacement(book(), replacement, [book()]), null)
})

test('validateReplacement requires a book number and a valid size and start', () => {
  assert.equal(validateReplacement(book(), { ...replacement, bookNumber: '' }, []), 'Enter the new book number.')
  assert.match(validateReplacement(book(), { ...replacement, bookSize: '' }, [])!, /Tickets in book/)
  assert.match(validateReplacement(book(), { ...replacement, startingTicketNumber: '0' }, [])!, /Starting ticket/)
})

test('validateReplacement needs a size that covers an unsized old book', () => {
  const unsized = book({ bookSize: 0, startingTicketNumber: 40 })
  assert.equal(
    validateReplacement(unsized, { ...replacement, bookSize: '30' }, []),
    'Book 567 started at ticket 40, so it has at least 39 tickets.',
  )
  assert.equal(validateReplacement(unsized, { ...replacement, bookSize: '39' }, []), null)
})

test('validateReplacement allows a new book smaller than the old one', () => {
  assert.equal(validateReplacement(book({ startingTicketNumber: 40 }), { ...replacement, bookSize: '30' }, []), null)
})

test('validateReplacement rejects book numbers already used for the game', () => {
  const old = book({ endedBooks: [{ bookNumber: '566', sold: 150 }] })
  for (const bookNumber of ['567', '566']) {
    assert.equal(
      validateReplacement(old, { ...replacement, bookNumber }, [old]),
      `Game 1234, book ${bookNumber} is already in the list.`,
    )
  }
  assert.equal(validateReplacement(old, replacement, [old, book({ id: 2, gameNumber: '9999', bookNumber: '568' })]), null)
})

test('rememberGame adds a game without changing the input', () => {
  const games = Object.freeze({})
  assert.deepEqual(rememberGame(games, book()), { '1234': { gameName: 'Lucky 7s', ticketPrice: 5, bookSize: 150 } })
  assert.deepEqual(games, {})
})

test('rememberGame replaces what was remembered and keeps other games', () => {
  const games = {
    '1234': { gameName: 'Lucky', ticketPrice: 1 as const, bookSize: 300 },
    '818': { gameName: 'Cash', ticketPrice: 10 as const, bookSize: 48 },
  }
  assert.deepEqual(rememberGame(games, book()), {
    '1234': { gameName: 'Lucky 7s', ticketPrice: 5, bookSize: 150 },
    '818': { gameName: 'Cash', ticketPrice: 10, bookSize: 48 },
  })
})

test('findBook matches current and ended books of the same game', () => {
  const listed = book({ endedBooks: [{ bookNumber: '566', sold: 150 }] })
  assert.equal(findBook([listed], '1234', '567'), listed)
  assert.equal(findBook([listed], '1234', '566'), listed)
  assert.equal(findBook([listed], '9999', '567'), undefined)
})

test('isSameBook matches a scan of the row book, with or without leading zeros', () => {
  const scan = { gameNumber: '786', bookNumber: '036446', ticketNumber: 26 }
  assert.equal(isSameBook(book({ gameNumber: '786', bookNumber: '036446' }), scan), true)
  assert.equal(isSameBook(book({ gameNumber: '786', bookNumber: '36446' }), scan), true)
  assert.equal(isSameBook(book({ gameNumber: '786', bookNumber: '036447' }), scan), false)
  assert.equal(isSameBook(book({ gameNumber: '787', bookNumber: '036446' }), scan), false)
})
