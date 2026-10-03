import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { NewBook, ScratchOffBook } from './book.ts'
import { booksReducer, diffBooks } from './booksReducer.ts'

const newBook: NewBook = {
  id: 1,
  gameName: 'Lucky 7s',
  gameNumber: '1234',
  ticketPrice: 5,
  bookNumber: '567',
  bookSize: 150,
  startingTicketNumber: 5,
}

const replacement = { bookNumber: '568', startingTicketNumber: 1, bookSize: 150 }

function freeze(books: ScratchOffBook[]) {
  return Object.freeze(books.map((book) => Object.freeze(book))) as ScratchOffBook[]
}

function withOneBook() {
  return freeze(booksReducer([], { type: 'add', book: newBook }))
}

function withTwoBooks() {
  return freeze(booksReducer(withOneBook(), { type: 'add', book: { ...newBook, id: 2, bookNumber: '568' } }))
}

test('add uses the slot as the id and starts current at the starting ticket', () => {
  assert.deepEqual(withOneBook(), [{ ...newBook, currentTicketNumber: 5, endedBooks: [] }])
})

test('add keeps books sorted by slot', () => {
  let state = booksReducer([], { type: 'add', book: { ...newBook, id: 5 } })
  state = booksReducer(state, { type: 'add', book: { ...newBook, id: 2, bookNumber: '568' } })
  state = booksReducer(state, { type: 'add', book: { ...newBook, id: 9, bookNumber: '569' } })
  assert.deepEqual(
    state.map((b) => b.id),
    [2, 5, 9],
  )
})

test('add appends without mutating existing state', () => {
  const state = withOneBook()
  const next = booksReducer(state, { type: 'add', book: { ...newBook, id: 2, bookNumber: '568' } })
  assert.equal(state.length, 1)
  assert.deepEqual(
    next.map((b) => b.bookNumber),
    ['567', '568'],
  )
})

test('updateCurrent changes only the matching book', () => {
  const state = withTwoBooks()
  const next = booksReducer(state, { type: 'updateCurrent', id: state[1].id, currentTicketNumber: 20 })
  assert.equal(next[0], state[0])
  assert.equal(next[1].currentTicketNumber, 20)
})

test('delete removes the matching book without mutating state', () => {
  const state = withOneBook()
  assert.deepEqual(booksReducer(state, { type: 'delete', id: state[0].id }), [])
  assert.equal(state.length, 1)
})

test('unknown ids leave books unchanged', () => {
  const state = withOneBook()
  assert.deepEqual(booksReducer(state, { type: 'delete', id: 99 }), state)
  assert.deepEqual(booksReducer(state, { type: 'updateCurrent', id: 99, currentTicketNumber: 9 }), state)
  assert.deepEqual(booksReducer(state, { type: 'replace', id: 99, replacement }), state)
})

test('replace counts the rest of the old book as sold and starts the new one', () => {
  const start = withOneBook()
  const state = freeze(booksReducer(start, { type: 'updateCurrent', id: start[0].id, currentTicketNumber: 30 }))
  assert.equal(state[0].currentTicketNumber, 30)
  const [book] = booksReducer(state, { type: 'replace', id: state[0].id, replacement })
  assert.deepEqual(book, {
    ...newBook,
    id: state[0].id,
    bookNumber: '568',
    startingTicketNumber: 1,
    currentTicketNumber: null,
    endedBooks: [{ bookNumber: '567', sold: 146 }],
  })
  assert.equal(state[0].bookNumber, '567')
})

test('replace uses the size from the form for books saved without one', () => {
  const state = freeze([{ ...withOneBook()[0], bookSize: 0 }])
  const [book] = booksReducer(state, { type: 'replace', id: state[0].id, replacement: { ...replacement, bookSize: 100 } })
  assert.deepEqual(book.endedBooks, [{ bookNumber: '567', sold: 96 }])
  assert.equal(book.bookSize, 100)
})

test('replace counts the old book with its own size, not the new book size', () => {
  const state = withOneBook()
  const [book] = booksReducer(state, { type: 'replace', id: state[0].id, replacement: { ...replacement, bookSize: 30 } })
  assert.deepEqual(book.endedBooks, [{ bookNumber: '567', sold: 146 }])
  assert.equal(book.bookSize, 30)
})

test('several replacements in one shift add up', () => {
  const state = withOneBook()
  const id = state[0].id
  let next = booksReducer(state, { type: 'replace', id, replacement })
  next = booksReducer(next, { type: 'replace', id, replacement: { ...replacement, bookNumber: '569' } })
  assert.deepEqual(next[0].endedBooks, [
    { bookNumber: '567', sold: 146 },
    { bookNumber: '568', sold: 150 },
  ])
  assert.equal(next[0].bookNumber, '569')
})

test('newShift moves current to start, empties current, and clears ended books', () => {
  const start = withTwoBooks()
  let state = booksReducer(start, { type: 'updateCurrent', id: start[0].id, currentTicketNumber: 30 })
  state = freeze(booksReducer(state, { type: 'replace', id: state[1].id, replacement: { ...replacement, bookNumber: '569' } }))
  const next = booksReducer(state, { type: 'newShift' })
  assert.deepEqual(
    next.map((b) => [b.bookNumber, b.startingTicketNumber, b.currentTicketNumber, b.endedBooks]),
    [
      ['567', 30, null, []],
      ['569', 1, null, []],
    ],
  )
  assert.equal(state[0].currentTicketNumber, 30)
})

test('newShift keeps start when current was never entered', () => {
  const state = booksReducer(withOneBook(), { type: 'newShift' })
  const next = booksReducer(state, { type: 'newShift' })
  assert.deepEqual(next, [{ ...newBook, id: state[0].id, currentTicketNumber: null, endedBooks: [] }])
})

test('diffBooks writes only the books an action changed', () => {
  const state = withTwoBooks()
  const next = booksReducer(state, { type: 'updateCurrent', id: state[1].id, currentTicketNumber: 20 })
  assert.deepEqual(diffBooks(state, next), { write: [next[1]], remove: [] })
})

test('diffBooks writes added and replaced books and removes deleted ones', () => {
  const state = withTwoBooks()
  assert.deepEqual(diffBooks(state, booksReducer(state, { type: 'delete', id: 1 })), { write: [], remove: [1] })
  const added = booksReducer(state, { type: 'add', book: { ...newBook, id: 3, bookNumber: '569' } })
  assert.deepEqual(diffBooks(state, added), { write: [added[2]], remove: [] })
  const replaced = booksReducer(state, { type: 'replace', id: 2, replacement })
  assert.deepEqual(diffBooks(state, replaced), { write: [replaced[1]], remove: [] })
})

test('diffBooks writes every book on a new shift and nothing when nothing changed', () => {
  const state = withTwoBooks()
  const next = booksReducer(state, { type: 'newShift' })
  assert.deepEqual(diffBooks(state, next).write, next)
  assert.deepEqual(diffBooks(state, booksReducer(state, { type: 'delete', id: 99 })), { write: [], remove: [] })
})
