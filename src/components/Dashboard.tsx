import { formatDollars, totals, type ScratchOffBook } from '../book.ts'

export function Dashboard({ books }: { books: ScratchOffBook[] }) {
  const { ticketsSold, revenue } = totals(books)

  return (
    <header className="dashboard">
      <h1>Scratch-off books</h1>
      <dl>
        <div>
          <dt>Tickets sold</dt>
          <dd data-testid="total-tickets">{ticketsSold.toLocaleString('en-US')}</dd>
        </div>
        <div>
          <dt>Revenue</dt>
          <dd data-testid="total-revenue">{formatDollars(revenue)}</dd>
        </div>
      </dl>
    </header>
  )
}
