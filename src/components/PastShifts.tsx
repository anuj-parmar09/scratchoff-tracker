import { formatDollars, totals } from '../book.ts'
import { formatDateTime } from '../exportPdf.ts'
import { KEEP_SHIFTS, type Shift } from '../shifts.ts'

type Props = {
  shifts: Shift[]
  onExport: (shift: Shift) => void
}

export function PastShifts({ shifts, onExport }: Props) {
  return (
    <section>
      <details className="past-shifts">
        <summary>
          <h2>Past shifts ({shifts.length})</h2>
        </summary>
        <p className="hint">Each shift is saved when Start new shift is clicked. The last {KEEP_SHIFTS} are kept.</p>
        {shifts.length === 0 ? (
          <p className="empty">No saved shifts yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Saved</th>
                  <th scope="col" className="num">Tickets sold</th>
                  <th scope="col" className="num">Revenue</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {shifts.map((shift) => {
                  const { ticketsSold, revenue } = totals(shift.books)
                  const saved = formatDateTime(new Date(shift.endedAt))
                  return (
                    <tr key={shift.id}>
                      <td>{saved}</td>
                      <td className="num">{ticketsSold.toLocaleString('en-US')}</td>
                      <td className="num">{formatDollars(revenue)}</td>
                      <td className="row-actions">
                        <button
                          type="button"
                          className="link"
                          onClick={() => onExport(shift)}
                          aria-label={`Export PDF for shift saved ${saved}`}
                        >
                          Export PDF
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </section>
  )
}
