import { formatDollars, totals, type ScratchOffBook } from '../book.ts'

type Props = {
  books: ScratchOffBook[]
  storeName: string
  /** Only for logins with more than one store. */
  onSwitchStore?: () => void
  onSignOut: () => void
}

export function Dashboard({ books, storeName, onSwitchStore, onSignOut }: Props) {
  const { ticketsSold, revenue } = totals(books)

  return (
    <header className="dashboard">
      <div className="store-heading">
        <p className="app-name">Scratch-off books</p>
        <h1>{storeName}</h1>
        <div className="header-actions">
          {onSwitchStore && (
            <button type="button" onClick={onSwitchStore}>
              Switch store
            </button>
          )}
          <button type="button" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </div>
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
