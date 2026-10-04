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

const pad = (n: number) => String(n).padStart(2, '0')

/** Local date as YYYY-MM-DD. */
export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** e.g. "Oct 3, 2026, 10:15 PM" */
export function formatDateTime(date: Date): string {
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** e.g. "taylor-ave-shift-2026-10-03-2215.pdf". The time keeps two shifts on one day apart. */
export function pdfFileName(label: string, date: Date): string {
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${slug}-${isoDate(date)}-${pad(date.getHours())}${pad(date.getMinutes())}.pdf`
}

/** The live books right now. */
export function exportCurrentPdf(books: ScratchOffBook[], storeName: string): Promise<void> {
  const now = new Date()
  return exportPdf(books, storeName, `Exported ${formatDateTime(now)}`, pdfFileName(storeName, now))
}

/** A saved shift, as it stood when Start new shift was clicked. */
export function exportShiftPdf(books: ScratchOffBook[], storeName: string, endedAt: number): Promise<void> {
  const saved = new Date(endedAt)
  return exportPdf(books, `${storeName} - shift report`, `Saved ${formatDateTime(saved)}`, pdfFileName(`${storeName} shift`, saved))
}

async function exportPdf(books: ScratchOffBook[], title: string, subtitle: string, fileName: string): Promise<void> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  doc.setFontSize(16)
  doc.text(title, 14, 18)
  doc.setFontSize(10)
  doc.text(subtitle, 14, 25)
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
  doc.save(fileName)
}
