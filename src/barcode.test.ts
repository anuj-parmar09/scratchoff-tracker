import { test } from 'node:test'
import assert from 'node:assert/strict'
import { looksLikeScan, misreadMessage, parseBarcode } from './barcode.ts'

test('parseBarcode reads a real 20-digit scan', () => {
  assert.deepEqual(parseBarcode('78603644602644937767'), { gameNumber: '786', bookNumber: '036446', ticketNumber: 26 })
})

test('parseBarcode reads game, book, and ticket and keeps leading zeros', () => {
  assert.deepEqual(parseBarcode('8180028140487970'), { gameNumber: '818', bookNumber: '002814', ticketNumber: 48 })
  assert.deepEqual(parseBarcode('0010000010019999'), { gameNumber: '001', bookNumber: '000001', ticketNumber: 1 })
})

test('parseBarcode ignores spaces and a trailing newline', () => {
  assert.deepEqual(parseBarcode(' 818 002814 048 7970\n'), parseBarcode('8180028140487970'))
})

test('parseBarcode ignores however many digits follow the ticket number', () => {
  const expected = { gameNumber: '786', bookNumber: '036446', ticketNumber: 26 }
  for (const text of ['786036446026', '7860364460264', '7860364460264493776712345']) {
    assert.deepEqual(parseBarcode(text), expected)
  }
})

test('parseBarcode rejects fewer than 12 digits or anything not a digit', () => {
  for (const text of ['', '123', '78603644602', '78603644602X44937767']) {
    assert.equal(parseBarcode(text), null)
  }
})

test('looksLikeScan spots runs of 10 or more digits', () => {
  for (const text of ['8180028140487970', '1234567890', 'Cash Blast8180028140487970', '81800281404879701234']) {
    assert.equal(looksLikeScan(text), true)
  }
  for (const text of ['', 'Cash Blast', '002814', '123456789', '818-002814-048-7970']) {
    assert.equal(looksLikeScan(text), false)
  }
})

test('misreadMessage shows what the scanner sent', () => {
  assert.equal(
    misreadMessage('78603644602'),
    'Couldn\'t read that barcode. The scanner sent "78603644602" (11 digits), but a ticket barcode has at least 12 digits. Scan the ticket again.',
  )
})
