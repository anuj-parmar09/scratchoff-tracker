import { useState } from 'react'
import { bookTotal, formatDollars, ticketsSold, validateCurrent, type ScratchOffBook } from '../book.ts'

type Props = {
  book: ScratchOffBook
  onUpdateCurrent: (value: number) => void
  onDelete: () => void
}

export function BookRow({ book, onUpdateCurrent, onDelete }: Props) {
  const [draft, setDraft] = useState(String(book.currentTicketNumber ?? ''))
  const [error, setError] = useState<string | null>(null)
  const [savedCurrent, setSavedCurrent] = useState(book.currentTicketNumber)
  if (savedCurrent !== book.currentTicketNumber) {
    setSavedCurrent(book.currentTicketNumber)
    setDraft(String(book.currentTicketNumber ?? ''))
    setError(null)
  }
  const label = `game ${book.gameNumber}, book ${book.bookNumber}`
  const errorId = `${book.id}-error`

  function save() {
    if (book.currentTicketNumber === null && draft.trim() === '') {
      setError(null)
      return
    }
    const validationError = validateCurrent(book, draft)
    setError(validationError)
    if (validationError) return
    setDraft(String(Number(draft)))
    onUpdateCurrent(Number(draft))
  }

  function confirmDelete() {
    if (window.confirm(`Delete ${book.gameName} (${label})?`)) onDelete()
  }

  return (
    <tr>
      <td>
        <span className="game-name">{book.gameName}</span>
        <span className="game-number">Game {book.gameNumber}</span>
      </td>
      <td>{book.bookNumber}</td>
      <td>
        <span className={`price price-${book.ticketPrice}`}>${book.ticketPrice}</span>
      </td>
      <td className="num">{book.startingTicketNumber}</td>
      <td className="num">
        <input
          className="current"
          inputMode="numeric"
          value={draft}
          aria-label={`Current ticket for ${label}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        />
        {error && (
          <span id={errorId} className="error" role="alert">
            {error}
          </span>
        )}
      </td>
      <td className="num" data-testid="sold">{ticketsSold(book)}</td>
      <td className="num" data-testid="total">{formatDollars(bookTotal(book))}</td>
      <td>
        <button type="button" className="delete" onClick={confirmDelete} aria-label={`Delete ${label}`}>
          Delete
        </button>
      </td>
    </tr>
  )
}
