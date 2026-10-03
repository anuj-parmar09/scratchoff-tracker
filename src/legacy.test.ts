import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clearLegacyData, loadBooks, loadGames } from './legacy.ts'

const store = new Map<string, string>()
globalThis.localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  removeItem: (key: string) => {
    store.delete(key)
  },
} as unknown as Storage

const saved = {
  id: 1,
  gameName: 'Lucky 7s',
  gameNumber: '1234',
  ticketPrice: 5,
  bookNumber: '567',
  startingTicketNumber: 5,
  currentTicketNumber: 30,
}

test('loadBooks returns no books when nothing is saved', () => {
  store.clear()
  assert.deepEqual(loadBooks(), [])
})

test('loadBooks fills in fields missing from older saved books', () => {
  store.set('scratchoff-books:v1', JSON.stringify([saved]))
  assert.deepEqual(loadBooks(), [{ ...saved, bookSize: 0, endedBooks: [] }])
})

test('loadBooks gives books with text ids the lowest free slots, in saved order', () => {
  const old = [
    { ...saved, id: 'a1b2', bookNumber: '100' },
    { ...saved, id: 2, bookNumber: '200' },
    { ...saved, id: 'c3d4', bookNumber: '300' },
  ]
  store.set('scratchoff-books:v1', JSON.stringify(old))
  assert.deepEqual(
    loadBooks().map((book) => [book.id, book.bookNumber]),
    [
      [1, '100'],
      [2, '200'],
      [3, '300'],
    ],
  )
})

test('loadBooks returns books sorted by slot', () => {
  store.set('scratchoff-books:v1', JSON.stringify([{ ...saved, id: 9 }, { ...saved, id: 4 }]))
  assert.deepEqual(
    loadBooks().map((book) => book.id),
    [4, 9],
  )
})

test('books saved with every field load back unchanged', () => {
  const books = [{ ...saved, bookSize: 150, endedBooks: [{ bookNumber: '566', sold: 3 }] }]
  store.set('scratchoff-books:v1', JSON.stringify(books))
  assert.deepEqual(loadBooks(), books)
})

test('loadGames returns no games when nothing is saved', () => {
  store.clear()
  assert.deepEqual(loadGames(), {})
})

test('saved games load back unchanged', () => {
  const games = { '818': { gameName: 'Cash Blast', ticketPrice: 10, bookSize: 48 } }
  store.set('scratchoff-games:v1', JSON.stringify(games))
  assert.deepEqual(loadGames(), games)
})

test('loadGames forgets names that were saved as barcodes', () => {
  store.set(
    'scratchoff-games:v1',
    JSON.stringify({
      '786': { gameName: '78603644602644937767', ticketPrice: 10, bookSize: 26 },
      '818': { gameName: 'Cash Blast', ticketPrice: 10, bookSize: 48 },
    }),
  )
  assert.deepEqual(loadGames(), { '818': { gameName: 'Cash Blast', ticketPrice: 10, bookSize: 48 } })
})

test('clearLegacyData removes the old books and games', () => {
  store.set('scratchoff-books:v1', JSON.stringify([saved]))
  store.set('scratchoff-games:v1', '{}')
  store.set('other', 'kept')
  clearLegacyData()
  assert.deepEqual([...store.keys()], ['other'])
  assert.deepEqual(loadBooks(), [])
})
