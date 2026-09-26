import { useState, type FormEvent } from 'react'
import { TICKET_PRICES, validateNewBook, type ScratchOffBook, type NewBook, type TicketPrice } from '../book.ts'

type Props = {
  books: ScratchOffBook[]
  onAdd: (book: NewBook) => void
}

export function AddBookForm({ books, onAdd }: Props) {
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const text = (name: string) => String(data.get(name)).trim()
    const values = {
      gameName: text('gameName'),
      gameNumber: text('gameNumber'),
      ticketPrice: Number(data.get('ticketPrice')) as TicketPrice,
      bookNumber: text('bookNumber'),
      startingTicketNumber: text('startingTicketNumber'),
    }
    const validationError = validateNewBook(values, books)
    setError(validationError)
    if (validationError) return
    onAdd({ ...values, startingTicketNumber: Number(values.startingTicketNumber) })
    form.reset()
    form.querySelector<HTMLInputElement>('[name=gameName]')!.focus()
  }

  return (
    <section aria-labelledby="add-book-heading">
      <h2 id="add-book-heading">Add a book</h2>
      <form className="add-book" onSubmit={handleSubmit} noValidate>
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
          Starting ticket
          <input name="startingTicketNumber" inputMode="numeric" defaultValue="0" autoComplete="off" />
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
