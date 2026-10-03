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
