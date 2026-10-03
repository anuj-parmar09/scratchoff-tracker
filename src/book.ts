import { looksLikeScan, type Barcode } from './barcode.ts'

export const TICKET_PRICES = [1, 2, 5, 10, 20, 30, 50] as const

export type TicketPrice = (typeof TICKET_PRICES)[number]

export const MAX_SLOT = 100

/** A book that sold out mid-shift and was replaced in the same row. */
export type EndedBook = { bookNumber: string; sold: number }

export type ScratchOffBook = {
  /** The slot the book sits in, 1 to MAX_SLOT. No two books share a slot, so it is also the id. */
  id: number
  gameName: string
  gameNumber: string
  ticketPrice: TicketPrice
  bookNumber: string
  /** Tickets run from 1 to bookSize. 0 for books saved before sizes were tracked. */
  bookSize: number
  startingTicketNumber: number
  /** The next ticket to sell. Null after a new shift starts, until it is entered. */
  currentTicketNumber: number | null
  endedBooks: EndedBook[]
}

export type NewBook = Omit<ScratchOffBook, 'currentTicketNumber' | 'endedBooks'>

export type NewBookForm = Omit<NewBook, 'id' | 'startingTicketNumber' | 'bookSize'> & {
  id: string
  startingTicketNumber: string
  bookSize: string
}

/** What the app remembers about a game, keyed by game number, to fill in later books. */
export type GameInfo = Pick<ScratchOffBook, 'gameName' | 'ticketPrice' | 'bookSize'>

export type Games = Record<string, GameInfo>

/** Earlier versions could save a scanned barcode as a game's name. Forget those so the name is typed again. */
export function forgetScannedNames(games: Games): Games {
  return Object.fromEntries(Object.entries(games).filter(([, game]) => !looksLikeScan(game.gameName)))
}

export type Replacement = Pick<ScratchOffBook, 'bookNumber' | 'startingTicketNumber' | 'bookSize'>

export type ReplacementForm = { bookNumber: string; startingTicketNumber: string; bookSize: string }

/** The lowest slot no book is using, or null when every slot is taken. */
export function nextFreeSlot(books: ScratchOffBook[]): number | null {
  for (let slot = 1; slot <= MAX_SLOT; slot++) {
    if (!books.some((book) => book.id === slot)) return slot
  }
  return null
}

export function ticketsSold(book: ScratchOffBook): number {
  const ended = book.endedBooks.reduce((sum, ended) => sum + ended.sold, 0)
  return ended + (book.currentTicketNumber === null ? 0 : book.currentTicketNumber - book.startingTicketNumber)
}

/** Tickets from the starting ticket through the end of the book. */
export function ticketsLeft(book: ScratchOffBook): number {
  return book.bookSize + 1 - book.startingTicketNumber
}

export function bookTotal(book: ScratchOffBook): number {
  return ticketsSold(book) * book.ticketPrice
}

export function totals(books: ScratchOffBook[]) {
  return {
    ticketsSold: books.reduce((sum, book) => sum + ticketsSold(book), 0),
    revenue: books.reduce((sum, book) => sum + bookTotal(book), 0),
  }
}

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export function formatDollars(amount: number): string {
  return dollars.format(amount)
}

function isWholeNumber(text: string): boolean {
  return /^\d+$/.test(text.trim())
}

function validateSizeAndStart(bookSize: string, startingTicketNumber: string): string | null {
  if (!isWholeNumber(bookSize) || Number(bookSize) < 1) {
    return 'Tickets in book must be a whole number, 1 or higher.'
  }
  const start = Number(startingTicketNumber)
  if (!isWholeNumber(startingTicketNumber) || start < 1 || start > Number(bookSize)) {
    return `Starting ticket must be a whole number from 1 to ${Number(bookSize)}.`
  }
  return null
}

/** Whether a scanned ticket comes from this row's book. Leading zeros may differ when a number was typed by hand. */
export function isSameBook(book: ScratchOffBook, scan: Barcode): boolean {
  return Number(book.gameNumber) === Number(scan.gameNumber) && Number(book.bookNumber) === Number(scan.bookNumber)
}

/** The row holding this book, either as its current book or one that ended this shift. */
export function findBook(books: ScratchOffBook[], gameNumber: string, bookNumber: string): ScratchOffBook | undefined {
  return books.find(
    (b) =>
      b.gameNumber === gameNumber &&
      (b.bookNumber === bookNumber || b.endedBooks.some((ended) => ended.bookNumber === bookNumber)),
  )
}

export function validateNewBook(book: NewBookForm, books: ScratchOffBook[]): string | null {
  const slot = Number(book.id)
  if (!isWholeNumber(book.id) || slot < 1 || slot > MAX_SLOT) {
    return `Slot must be a whole number from 1 to ${MAX_SLOT}.`
  }
  const taken = books.find((b) => b.id === slot)
  if (taken) return `Slot ${slot} is already used by ${taken.gameName}.`
  if (!book.gameName || !book.gameNumber || !book.bookNumber) {
    return 'Fill in game name, game number, and book number.'
  }
  if (looksLikeScan(book.gameName)) return 'Game name looks like a barcode. Type the name of the game.'
  const sizeError = validateSizeAndStart(book.bookSize, book.startingTicketNumber)
  if (sizeError) return sizeError
  if (findBook(books, book.gameNumber, book.bookNumber)) {
    return `Game ${book.gameNumber}, book ${book.bookNumber} is already in the list.`
  }
  return null
}

export function validateReplacement(
  book: ScratchOffBook,
  replacement: ReplacementForm,
  books: ScratchOffBook[],
): string | null {
  if (!replacement.bookNumber) return 'Enter the new book number.'
  const sizeError = validateSizeAndStart(replacement.bookSize, replacement.startingTicketNumber)
  if (sizeError) return sizeError
  // Books saved before sizes were tracked are counted with the size given here, which must cover their start
  if (book.bookSize === 0 && Number(replacement.bookSize) < book.startingTicketNumber - 1) {
    return `Book ${book.bookNumber} started at ticket ${book.startingTicketNumber}, so it has at least ${book.startingTicketNumber - 1} tickets.`
  }
  if (findBook(books, book.gameNumber, replacement.bookNumber)) {
    return `Game ${book.gameNumber}, book ${replacement.bookNumber} is already in the list.`
  }
  return null
}

export function validateCurrent(book: ScratchOffBook, text: string): string | null {
  if (!isWholeNumber(text)) return 'Enter a whole number.'
  const current = Number(text)
  if (current < book.startingTicketNumber) {
    return `Current ticket must be ${book.startingTicketNumber} or higher.`
  }
  if (book.bookSize > 0 && current > book.bookSize + 1) {
    return `Current ticket must be ${book.bookSize + 1} or lower. If this book ran out, use New book.`
  }
  return null
}
