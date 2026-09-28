import type { NewBook, ScratchOffBook } from './book.ts'

export type BooksAction =
  | { type: 'add'; book: NewBook }
  | { type: 'updateCurrent'; id: string; currentTicketNumber: number }
  | { type: 'delete'; id: string }
  | { type: 'newShift' }

export function booksReducer(books: ScratchOffBook[], action: BooksAction): ScratchOffBook[] {
  switch (action.type) {
    case 'add':
      return [
        ...books,
        {
          ...action.book,
          id: `${action.book.gameNumber}-${action.book.bookNumber}`,
          currentTicketNumber: action.book.startingTicketNumber,
        },
      ]
    case 'updateCurrent':
      return books.map((book) =>
        book.id === action.id ? { ...book, currentTicketNumber: action.currentTicketNumber } : book,
      )
    case 'delete':
      return books.filter((book) => book.id !== action.id)
    case 'newShift':
      return books.map((book) => ({
        ...book,
        startingTicketNumber: book.currentTicketNumber ?? book.startingTicketNumber,
        currentTicketNumber: null,
      }))
  }
}
