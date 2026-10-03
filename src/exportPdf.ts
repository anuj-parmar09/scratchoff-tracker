import { bookTotal, formatDollars, ticketsSold, totals, type ScratchOffBook } from './book.ts'

export const PDF_HEAD = ['Slot', 'Game', 'Game #', 'Book', 'Price', 'Start', 'Current', 'Sold', 'Total']

function bookCell(book: ScratchOffBook): string {
  if (book.endedBooks.length === 0) return book.bookNumber
  const ended = book.endedBooks.map((ended) => `+${ended.sold} from ${ended.bookNumber}`).join(', ')
  return `${book.bookNumber} (${ended})`
}

export function pdfBody(books: ScratchOffBook[]): string[][] {
  return books.map((book) => [
    String(book.id),
    book.gameName,
    book.gameNumber,
    bookCell(book),
    `$${book.ticketPrice}`,
    String(book.startingTicketNumber),
    String(book.currentTicketNumber ?? ''),
    String(ticketsSold(book)),
    formatDollars(bookTotal(book)),
  ])
}

export function pdfFoot(books: ScratchOffBook[]): string[] {
  const { ticketsSold, revenue } = totals(books)
  return ['Total', '', '', '', '', '', '', ticketsSold.toLocaleString('en-US'), formatDollars(revenue)]
}

/** Local date as YYYY-MM-DD. */
export function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export async function exportPdf(books: ScratchOffBook[]): Promise<void> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const now = new Date()
  const doc = new jsPDF()
  doc.setFontSize(16)
  doc.text('Scratch-off books', 14, 18)
  doc.setFontSize(10)
  doc.text(now.toLocaleString('en-US'), 14, 25)
  autoTable(doc, {
    startY: 30,
    head: [PDF_HEAD],
    body: pdfBody(books),
    foot: [pdfFoot(books)],
    headStyles: { fillColor: [28, 42, 41] },
    footStyles: { fillColor: [232, 235, 229], textColor: [28, 42, 41] },
    // Right-align the number columns in the header, body, and footer
    didParseCell: ({ cell, column }) => {
      if (column.index >= 5) cell.styles.halign = 'right'
    },
  })
  doc.save(`scratchoff-books-${isoDate(now)}.pdf`)
}
