import { useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  TICKET_PRICES,
  findBook,
  nextFreeSlot,
  validateNewBook,
  type Games,
  type NewBook,
  type ScratchOffBook,
  type TicketPrice,
} from '../book.ts'
import { misreadMessage } from '../barcode.ts'
import { useBarcodeScanner } from '../useBarcodeScanner.ts'

type Props = {
  books: ScratchOffBook[]
  games: Games
  /** Rejects if another device filled the slot first. */
  onAdd: (book: NewBook) => Promise<void>
}

export function AddBookForm({ books, games, onAdd }: Props) {
  const [error, setError] = useState<string | null>(null)

  const scanner = useBarcodeScanner((scan, input) => {
    const form = input.form!
    const listed = findBook(books, scan.gameNumber, scan.bookNumber)
    if (listed) {
      setError(`Game ${scan.gameNumber}, book ${scan.bookNumber} is already in slot ${listed.id}.`)
      return
    }
    setError(null)
    const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement
    // The scanned ticket is the last one in the book, so its number is the book size
    field('gameNumber').value = scan.gameNumber
    field('bookNumber').value = scan.bookNumber
    field('bookSize').value = String(scan.ticketNumber)
    field('startingTicketNumber').value = '1'
    const game = games[scan.gameNumber]
    if (game) {
      field('gameName').value = game.gameName
      field('ticketPrice').value = String(game.ticketPrice)
      form.querySelector<HTMLButtonElement>('button[type=submit]')!.focus()
    } else {
      // A new game's name is typed by hand. Keep it if it was typed before scanning into the name field.
      if (input.name !== 'gameName') field('gameName').value = ''
      field('gameName').focus()
    }
  }, (raw) => setError(misreadMessage(raw)))

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (scanner.onKeyDown(event)) return
    const input = event.target
    // Enter in the scan box without a barcode means the scan was misread
    if (event.key === 'Enter' && input instanceof HTMLInputElement && input.name === 'scan') {
      event.preventDefault()
      setError(misreadMessage(input.value))
      input.value = ''
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const text = (name: string) => String(data.get(name)).trim()
    const values = {
      id: text('slot'),
      gameName: text('gameName'),
      gameNumber: text('gameNumber'),
      ticketPrice: Number(data.get('ticketPrice')) as TicketPrice,
      bookNumber: text('bookNumber'),
      bookSize: text('bookSize'),
      startingTicketNumber: text('startingTicketNumber'),
    }
    const validationError = validateNewBook(values, books)
    setError(validationError)
    if (validationError) return
    const slot = Number(values.id)
    onAdd({ ...values, id: slot, bookSize: Number(values.bookSize), startingTicketNumber: Number(values.startingTicketNumber) })
      .catch(() => setError(`Slot ${slot} was just used on another device. Add this book to a different slot.`))
    form.reset()
    form.querySelector<HTMLInputElement>('[name=scan]')!.focus()
  }

  return (
    <section aria-labelledby="add-book-heading">
      <h2 id="add-book-heading">Add a book</h2>
      <form className="add-book" onSubmit={handleSubmit} onInput={scanner.onInput} onKeyDown={handleKeyDown} noValidate>
        <label className="scan">
          Scan barcode
          <input
            name="scan"
            inputMode="numeric"
            placeholder="Scan the last ticket of the book"
            autoComplete="off"
            autoFocus
          />
        </label>
        <label>
          Slot
          <input name="slot" inputMode="numeric" defaultValue={nextFreeSlot(books) ?? ''} autoComplete="off" />
        </label>
        <label className="field-wide">
          Game name
          <input name="gameName" autoComplete="off" />
        </label>
        <label>
          Game number
          <input name="gameNumber" inputMode="numeric" autoComplete="off" />
        </label>
        <label>
          Book number
          <input name="bookNumber" inputMode="numeric" autoComplete="off" />
        </label>
        <label>
          Ticket price
          <select name="ticketPrice" defaultValue="5">
            {TICKET_PRICES.map((price) => (
              <option key={price} value={price}>
                ${price}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tickets in book
          <input name="bookSize" inputMode="numeric" autoComplete="off" />
        </label>
        <label>
          Starting ticket
          <input name="startingTicketNumber" inputMode="numeric" defaultValue="1" autoComplete="off" />
        </label>
        <button type="submit">Add book</button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
