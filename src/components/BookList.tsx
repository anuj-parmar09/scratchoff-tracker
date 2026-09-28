import type { ScratchOffBook } from '../book.ts'
import { BookRow } from './BookRow.tsx'
import { exportPdf } from '../exportPdf.ts'

type Props = {
  books: ScratchOffBook[]
  onUpdateCurrent: (id: string, currentTicketNumber: number) => void
  onDelete: (id: string) => void
  onNewShift: () => void
}

export function BookList({ books, onUpdateCurrent, onDelete, onNewShift }: Props) {
  function confirmNewShift() {
    if (window.confirm('Start a new shift? Current tickets become the new starting tickets.')) onNewShift()
  }

  return (
    <section aria-labelledby="books-heading">
      <div className="section-header">
        <h2 id="books-heading">Active books</h2>
        {books.length > 0 && (
          <div className="actions">
            <button type="button" className="secondary" onClick={() => exportPdf(books)}>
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
                  onUpdateCurrent={(value) => onUpdateCurrent(book.id, value)}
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
