import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { NewBook, ScratchOffBook } from './book.ts'
import { booksReducer } from './booksReducer.ts'

const newBook: NewBook = {
  gameName: 'Lucky 7s',
  gameNumber: '1234',
  ticketPrice: 5,
  bookNumber: '567',
  startingTicketNumber: 5,
}

function freeze(books: ScratchOffBook[]) {
  return Object.freeze(books) as ScratchOffBook[]
}

function withOneBook() {
  return freeze(booksReducer([], { type: 'add', book: newBook }))
}

test('add creates a book whose current ticket equals the starting ticket', () => {
  assert.deepEqual(withOneBook(), [{ ...newBook, id: '1234-567', currentTicketNumber: 5 }])
})

test('add appends without mutating existing state', () => {
  const state = withOneBook()
  const next = booksReducer(state, { type: 'add', book: { ...newBook, bookNumber: '568' } })
  assert.equal(state.length, 1)
  assert.deepEqual(
    next.map((b) => b.id),
    ['1234-567', '1234-568'],
  )
})

test('updateCurrent changes only the matching book', () => {
  const state = booksReducer(withOneBook(), { type: 'add', book: { ...newBook, bookNumber: '568' } })
  const next = booksReducer(state, { type: 'updateCurrent', id: '1234-568', currentTicketNumber: 20 })
  assert.equal(next[0], state[0])
  assert.equal(next[1].currentTicketNumber, 20)
  assert.equal(state[1].currentTicketNumber, 5)
})

test('delete removes the matching book without mutating state', () => {
  const state = withOneBook()
  assert.deepEqual(booksReducer(state, { type: 'delete', id: '1234-567' }), [])
  assert.equal(state.length, 1)
})

test('unknown ids leave books unchanged', () => {
  const state = withOneBook()
  assert.deepEqual(booksReducer(state, { type: 'delete', id: 'nope' }), state)
  assert.deepEqual(booksReducer(state, { type: 'updateCurrent', id: 'nope', currentTicketNumber: 9 }), state)
})

test('newShift moves current to start and empties current', () => {
  const state = freeze(
    booksReducer(booksReducer(withOneBook(), { type: 'add', book: { ...newBook, bookNumber: '568' } }), {
      type: 'updateCurrent',
      id: '1234-567',
      currentTicketNumber: 30,
    }),
  )
  const next = booksReducer(state, { type: 'newShift' })
  assert.deepEqual(
    next.map((b) => [b.startingTicketNumber, b.currentTicketNumber]),
    [
      [30, null],
      [5, null],
    ],
  )
  assert.equal(state[0].currentTicketNumber, 30)
})

test('newShift keeps start when current was never entered', () => {
  const state = booksReducer(withOneBook(), { type: 'newShift' })
  const next = booksReducer(state, { type: 'newShift' })
  assert.deepEqual(next, [{ ...newBook, id: '1234-567', currentTicketNumber: null }])
})
