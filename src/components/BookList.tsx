import type { Replacement, ScratchOffBook } from '../book.ts'
import { BookRow } from './BookRow.tsx'

type Props = {
  books: ScratchOffBook[]
  onUpdateCurrent: (id: number, currentTicketNumber: number) => void
  onReplace: (id: number, replacement: Replacement) => void
  onDelete: (id: number) => void
  onNewShift: () => void
  onExport: () => void
}

export function BookList({ books, onUpdateCurrent, onReplace, onDelete, onNewShift, onExport }: Props) {
  function confirmNewShift() {
    const message = 'Start a new shift? This shift is saved to Past shifts, and current tickets become the new starting tickets.'
    if (window.confirm(message)) onNewShift()
  }

  return (
    <section aria-labelledby="books-heading">
      <div className="section-header">
        <h2 id="books-heading">Active books</h2>
        {books.length > 0 && (
          <div className="actions">
            <button type="button" className="secondary" onClick={onExport}>
              Export PDF
            </button>
            <button type="button" onClick={confirmNewShift}>
              Start new shift
            </button>
          </div>
        )}
      </div>
      {books.length === 0 ? (
        <p className="empty">No active books yet. Add the first one above to start tracking sales.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" className="slot">Slot</th>
                <th scope="col">Game</th>
                <th scope="col">Book</th>
                <th scope="col">Price</th>
                <th scope="col" className="num">Start</th>
                <th scope="col" className="num">Current</th>
                <th scope="col" className="num">Sold</th>
                <th scope="col" className="num">Total</th>
                <th scope="col"><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {books.map((book) => (
                <BookRow
                  key={book.id}
                  book={book}
                  books={books}
                  onUpdateCurrent={(value) => onUpdateCurrent(book.id, value)}
                  onReplace={(replacement) => onReplace(book.id, replacement)}
                  onDelete={() => onDelete(book.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
