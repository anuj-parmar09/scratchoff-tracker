import { ticketsLeft, type NewBook, type Replacement, type ScratchOffBook } from './book.ts'

export type BooksAction =
  | { type: 'add'; book: NewBook }
  | { type: 'updateCurrent'; id: number; currentTicketNumber: number }
  | { type: 'replace'; id: number; replacement: Replacement }
  | { type: 'delete'; id: number }
  | { type: 'newShift' }

export function booksReducer(books: ScratchOffBook[], action: BooksAction): ScratchOffBook[] {
  switch (action.type) {
    case 'add':
      return [
        ...books,
        { ...action.book, currentTicketNumber: action.book.startingTicketNumber, endedBooks: [] },
      ].toSorted((a, b) => a.id - b.id)
    case 'updateCurrent':
      return books.map((book) =>
        book.id === action.id ? { ...book, currentTicketNumber: action.currentTicketNumber } : book,
      )
    case 'replace':
      // The old book sold out, so every ticket from its start to the end of the book counts as sold.
      // Books saved before sizes were tracked use the size given for the replacement.
      return books.map((book) =>
        book.id === action.id
          ? {
              ...book,
              ...action.replacement,
              currentTicketNumber: null,
              endedBooks: [
                ...book.endedBooks,
                {
                  bookNumber: book.bookNumber,
                  sold: ticketsLeft({ ...book, bookSize: book.bookSize || action.replacement.bookSize }),
                },
              ],
            }
          : book,
      )
    case 'delete':
      return books.filter((book) => book.id !== action.id)
    case 'newShift':
      return books.map((book) => ({
        ...book,
        startingTicketNumber: book.currentTicketNumber ?? book.startingTicketNumber,
        currentTicketNumber: null,
        endedBooks: [],
      }))
  }
}

/**
 * What changed between two lists of books, so only those documents are saved.
 * The reducer keeps every unchanged book as the same object, so comparing by reference is enough.
 */
export function diffBooks(before: ScratchOffBook[], after: ScratchOffBook[]) {
  const kept = new Set(after.map((book) => book.id))
  return {
    write: after.filter((book) => !before.includes(book)),
    remove: before.filter((book) => !kept.has(book.id)).map((book) => book.id),
  }
}
