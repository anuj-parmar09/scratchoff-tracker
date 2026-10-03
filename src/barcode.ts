export type Barcode = { gameNumber: string; bookNumber: string; ticketNumber: number }

/**
 * Reads a ticket barcode: game (3 digits), book (6), ticket (3), then digits the app doesn't use.
 * How many digits follow varies between scans, so only the first 12 are required.
 */
export function parseBarcode(text: string): Barcode | null {
  const digits = text.replace(/\s/g, '')
  if (!/^\d{12,}$/.test(digits)) return null
  return {
    gameNumber: digits.slice(0, 3),
    bookNumber: digits.slice(3, 9),
    ticketNumber: Number(digits.slice(9, 12)),
  }
}

/** A run of 10 or more digits can't be a slot, book number, or name typed by hand, so it came from a scanner. */
export function looksLikeScan(text: string): boolean {
  return /\d{10}/.test(text)
}

export function misreadMessage(raw: string): string {
  const digits = raw.replace(/\D/g, '').length
  return `Couldn't read that barcode. The scanner sent "${raw}" (${digits} digits), but a ticket barcode has at least 12 digits. Scan the ticket again.`
}
