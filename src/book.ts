export const TICKET_PRICES = [1, 2, 5, 10, 20, 30, 50] as const

export type TicketPrice = (typeof TICKET_PRICES)[number]

export type ScratchOffBook = {
  id: string
  gameName: string
  gameNumber: string
  ticketPrice: TicketPrice
  bookNumber: string
  startingTicketNumber: number
  /** Null after a new shift starts, until the current ticket is entered. */
  currentTicketNumber: number | null
}

export type NewBook = Omit<ScratchOffBook, 'id' | 'currentTicketNumber'>

export type NewBookForm = Omit<NewBook, 'startingTicketNumber'> & { startingTicketNumber: string }

export function ticketsSold(book: ScratchOffBook): number {
  return book.currentTicketNumber === null ? 0 : book.currentTicketNumber - book.startingTicketNumber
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

export function validateNewBook(book: NewBookForm, books: ScratchOffBook[]): string | null {
  if (!book.gameName || !book.gameNumber || !book.bookNumber) {
    return 'Fill in game name, game number, and book number.'
  }
  if (!isWholeNumber(book.startingTicketNumber)) {
    return 'Starting ticket number must be a whole number, 0 or higher.'
  }
  if (books.some((b) => b.gameNumber === book.gameNumber && b.bookNumber === book.bookNumber)) {
    return `Game ${book.gameNumber}, book ${book.bookNumber} is already in the list.`
  }
  return null
}

export function validateCurrent(book: ScratchOffBook, text: string): string | null {
  if (!isWholeNumber(text)) return 'Enter a whole number.'
  if (Number(text) < book.startingTicketNumber) {
    return `Current ticket must be ${book.startingTicketNumber} or higher.`
  }
  return null
}
