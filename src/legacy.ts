import { forgetScannedNames, nextFreeSlot, type Games, type ScratchOffBook } from './book.ts'

// Before Firebase, books and remembered games were kept in this browser's localStorage.
// They are read once so they can be uploaded to a store, then cleared.
const KEY = 'scratchoff-books:v1'
const GAMES_KEY = 'scratchoff-games:v1'

// Older saved books have text ids instead of slots, and may lack size and replacement fields
type SavedBook = Omit<ScratchOffBook, 'id' | 'bookSize' | 'endedBooks'> &
  Partial<Pick<ScratchOffBook, 'bookSize' | 'endedBooks'>> & { id: number | string }

export function loadBooks(): ScratchOffBook[] {
  const saved: SavedBook[] = JSON.parse(localStorage.getItem(KEY) ?? '[]')
  const books: ScratchOffBook[] = []
  const load = (book: SavedBook, id: number) =>
    books.push({ ...book, id, bookSize: book.bookSize ?? 0, endedBooks: book.endedBooks ?? [] })
  for (const book of saved) if (typeof book.id === 'number') load(book, book.id)
  for (const book of saved) if (typeof book.id === 'string') load(book, nextFreeSlot(books)!)
  return books.toSorted((a, b) => a.id - b.id)
}

export function loadGames(): Games {
  return forgetScannedNames(JSON.parse(localStorage.getItem(GAMES_KEY) ?? '{}'))
}

export function clearLegacyData(): void {
  localStorage.removeItem(KEY)
  localStorage.removeItem(GAMES_KEY)
}
