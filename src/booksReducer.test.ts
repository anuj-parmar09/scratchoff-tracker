import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { NewBook } from './book.ts'
import { booksReducer } from './booksReducer.ts'

const newBook: NewBook = {
  gameName: 'Lucky 7s',
  gameNumber: '1234',
  ticketPrice: 5,
  bookNumber: '567',
  startingTicketNumber: 5,
}

function withOneBook() {
  return Object.freeze(booksReducer([], { type: 'add', book: newBook }))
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
