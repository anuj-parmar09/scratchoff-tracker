import { useRef, useState, type FormEvent } from 'react'
import { misreadMessage } from '../barcode.ts'
import { useBarcodeScanner } from '../useBarcodeScanner.ts'
import {
  bookTotal,
  formatDollars,
  ticketsSold,
  isSameBook,
  validateCurrent,
  validateReplacement,
  type Replacement,
  type ScratchOffBook,
} from '../book.ts'

type Props = {
  book: ScratchOffBook
  books: ScratchOffBook[]
  onUpdateCurrent: (value: number) => void
  onReplace: (replacement: Replacement) => void
  onDelete: () => void
}

export function BookRow({ book, books, onUpdateCurrent, onReplace, onDelete }: Props) {
  const [draft, setDraft] = useState(String(book.currentTicketNumber ?? ''))
  const [error, setError] = useState<string | null>(null)
  const [savedCurrent, setSavedCurrent] = useState(book.currentTicketNumber)
  if (savedCurrent !== book.currentTicketNumber) {
    setSavedCurrent(book.currentTicketNumber)
    setDraft(String(book.currentTicketNumber ?? ''))
    setError(null)
  }
  const [replacing, setReplacing] = useState(false)
  const [replaceError, setReplaceError] = useState<string | null>(null)
  const label = `game ${book.gameNumber}, book ${book.bookNumber}`
  const errorId = `current-error-${book.id}`

  /** Returns true when a new Current was saved. */
  function save(text = draft): boolean {
    if (book.currentTicketNumber === null && text.trim() === '') {
      setError(null)
      return false
    }
    const validationError = validateCurrent(book, text)
    setError(validationError)
    if (validationError) return false
    setDraft(String(Number(text)))
    onUpdateCurrent(Number(text))
    return true
  }

  // Set when a scan moves the cursor on. That blur must not save, since the draft still holds the scanned digits.
  const skipBlurSave = useRef(false)

  // A scan of the book's top ticket sets Current to that ticket's number, then moves on to the next row
  const currentScanner = useBarcodeScanner(
    (scan, input) => {
      if (!isSameBook(book, scan)) {
        setDraft(String(book.currentTicketNumber ?? ''))
        setError(`That ticket is from game ${scan.gameNumber}, book ${scan.bookNumber}, not this book.`)
        return
      }
      setDraft(String(scan.ticketNumber))
      if (!save(String(scan.ticketNumber))) return
      const rows = [...input.closest('tbody')!.querySelectorAll<HTMLInputElement>('input.current')]
      const next = rows[rows.indexOf(input) + 1]
      if (next) {
        skipBlurSave.current = true
        next.focus()
      }
    },
    (raw) => {
      setDraft(String(book.currentTicketNumber ?? ''))
      setError(misreadMessage(raw))
    },
  )

  function confirmDelete() {
    if (window.confirm(`Delete ${book.gameName} (${label})?`)) onDelete()
  }

  function closeReplace() {
    setReplacing(false)
    setReplaceError(null)
  }

  // A scan of the new book's last ticket fills in its book number and size instead of submitting
  const scanner = useBarcodeScanner((scan, input) => {
    const form = input.form!
    if (scan.gameNumber !== book.gameNumber) {
      setReplaceError(`That ticket is from game ${scan.gameNumber}, not game ${book.gameNumber}.`)
      return
    }
    setReplaceError(null)
    const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement
    field('bookNumber').value = scan.bookNumber
    field('bookSize').value = String(scan.ticketNumber)
    field('startingTicketNumber').value = '1'
    form.querySelector<HTMLButtonElement>('button[type=submit]')!.focus()
  }, (raw) => setReplaceError(misreadMessage(raw)))

  function handleReplace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (name: string) => String(data.get(name)).trim()
    const values = {
      bookNumber: text('bookNumber'),
      startingTicketNumber: text('startingTicketNumber'),
      bookSize: text('bookSize'),
    }
    const validationError = validateReplacement(book, values, books)
    setReplaceError(validationError)
    if (validationError) return
    closeReplace()
    onReplace({
      bookNumber: values.bookNumber,
      startingTicketNumber: Number(values.startingTicketNumber),
      bookSize: Number(values.bookSize),
    })
  }

  return (
    <>
      <tr className={replacing ? 'replacing' : undefined}>
        <td className="slot">{book.id}</td>
        <td>
          <span className="game-name">{book.gameName}</span>
          <span className="game-number">Game {book.gameNumber}</span>
        </td>
        <td>
          {book.bookNumber}
          {book.endedBooks.map((ended) => (
            <span key={ended.bookNumber} className="ended-note">
              +{ended.sold} from book {ended.bookNumber}
            </span>
          ))}
        </td>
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
            onBlur={() => {
              if (skipBlurSave.current) skipBlurSave.current = false
              else save()
            }}
            onInput={currentScanner.onInput}
            onKeyDown={(event) => {
              if (!currentScanner.onKeyDown(event) && event.key === 'Enter') event.currentTarget.blur()
            }}
          />
          {error && (
            <span id={errorId} className="error" role="alert">
              {error}
            </span>
          )}
        </td>
        <td className="num" data-testid="sold">{ticketsSold(book)}</td>
        <td className="num" data-testid="total">{formatDollars(bookTotal(book))}</td>
        <td className="row-actions">
          <button
            type="button"
            className="link"
            onClick={() => setReplacing(true)}
            disabled={replacing}
            aria-label={`New book for ${label}`}
          >
            New book
          </button>
          <button type="button" className="delete" onClick={confirmDelete} aria-label={`Delete ${label}`}>
            Delete
          </button>
        </td>
      </tr>
      {replacing && (
        <tr className="replace-row">
          <td colSpan={9}>
            <form
              className="replace-book"
              onSubmit={handleReplace}
              onInput={scanner.onInput}
              onKeyDown={scanner.onKeyDown}
              aria-label={`Replace book ${book.bookNumber}`}
              noValidate
            >
              <p>
                Book {book.bookNumber} ran out. Its tickets from {book.startingTicketNumber} to the end count as
                sold.
              </p>
              <label>
                New book number
                <input name="bookNumber" inputMode="numeric" autoComplete="off" autoFocus />
              </label>
              <label>
                Starting ticket
                <input name="startingTicketNumber" inputMode="numeric" defaultValue="1" autoComplete="off" />
              </label>
              <label>
                Tickets in book
                <input
                  name="bookSize"
                  inputMode="numeric"
                  defaultValue={book.bookSize || ''}
                  autoComplete="off"
                />
              </label>
              <div className="actions">
                <button type="button" className="secondary" onClick={closeReplace}>
                  Cancel
                </button>
                <button type="submit">Replace</button>
              </div>
              {replaceError && (
                <p className="error" role="alert">
                  {replaceError}
                </p>
              )}
            </form>
          </td>
        </tr>
      )}
    </>
  )
}
