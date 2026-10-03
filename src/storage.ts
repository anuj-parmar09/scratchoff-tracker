import { looksLikeScan } from './barcode.ts'
import { nextFreeSlot, type Games, type ScratchOffBook } from './book.ts'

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

export function saveBooks(books: ScratchOffBook[]): void {
  localStorage.setItem(KEY, JSON.stringify(books))
}

export function loadGames(): Games {
  const games: Games = JSON.parse(localStorage.getItem(GAMES_KEY) ?? '{}')
  // Earlier versions could save a scanned barcode as a game's name. Forget those so the name is typed again.
  return Object.fromEntries(Object.entries(games).filter(([, game]) => !looksLikeScan(game.gameName)))
}

export function saveGames(games: Games): void {
  localStorage.setItem(GAMES_KEY, JSON.stringify(games))
}
