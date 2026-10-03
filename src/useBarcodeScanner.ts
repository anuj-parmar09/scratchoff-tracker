import { useRef, type FormEvent, type KeyboardEvent } from 'react'
import { looksLikeScan, parseBarcode, type Barcode } from './barcode.ts'

// A scanner types a barcode as one quick burst of keys. A pause this long between keys ends the burst.
const PAUSE_MS = 300

/**
 * Handlers for a form, or a single input, that picks up barcode scans in any of its fields.
 * A scanner types into whichever field has focus and may end with Enter, Tab, or nothing.
 * The scan is taken back out of the field and passed to onScan, or to onMisread if it isn't a ticket barcode.
 */
export function useBarcodeScanner(
  onScan: (scan: Barcode, input: HTMLInputElement) => void,
  onMisread: (raw: string) => void,
) {
  const pending = useRef<number>(undefined)
  const lastKeyAt = useRef(0)
  // What the field held before the current burst of keys, so text typed earlier is kept
  const before = useRef<{ input: EventTarget | null; value: string }>({ input: null, value: '' })
  const scanEndedAt = useRef(0)

  function take(input: HTMLInputElement): boolean {
    window.clearTimeout(pending.current)
    const start = before.current
    const prefix = start.input === input && input.value.startsWith(start.value) ? start.value : ''
    const raw = input.value.slice(prefix.length).trim()
    if (!looksLikeScan(raw)) return false
    input.value = prefix
    lastKeyAt.current = 0
    scanEndedAt.current = Date.now()
    const scan = parseBarcode(raw)
    if (scan) onScan(scan, input)
    else onMisread(raw)
    return true
  }

  return {
    onInput(event: FormEvent<HTMLElement>) {
      const input = event.target
      window.clearTimeout(pending.current)
      if (input instanceof HTMLInputElement && looksLikeScan(input.value)) {
        // Scanners that send no Enter or Tab: the scan is over once the keys stop
        pending.current = window.setTimeout(() => take(input), PAUSE_MS)
      }
    },
    /** Returns true when the key ended a scan, so it must not submit the form or move focus. */
    onKeyDown(event: KeyboardEvent<HTMLElement>): boolean {
      const input = event.target
      const now = Date.now()
      if (event.key === 'Enter' || event.key === 'Tab') {
        // The scanner's own Enter or Tab may arrive just after the scan was already taken
        const endsScan =
          (input instanceof HTMLInputElement && take(input)) ||
          now - scanEndedAt.current < PAUSE_MS
        scanEndedAt.current = 0
        if (endsScan) event.preventDefault()
        return endsScan
      }
      if (event.key.length === 1 && input instanceof HTMLInputElement) {
        if (now - lastKeyAt.current > PAUSE_MS || before.current.input !== input) {
          before.current = { input, value: input.value }
        }
        lastKeyAt.current = now
        scanEndedAt.current = 0
      }
      return false
    },
  }
}
