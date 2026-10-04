import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, reloadWhenSaved, saveGameAsAdmin, saved, test } from './fixtures.ts'

type Book = { slot: string; name: string; game: string; book: string; price: string; size: string; start: string }

async function addBook(page: Page, { slot, name, game, book, price, size, start }: Book) {
  await page.getByLabel('Slot').fill(slot)
  await page.getByLabel('Game name').fill(name)
  await page.getByLabel('Game number').fill(game)
  await page.getByLabel('Book number').fill(book)
  await page.getByLabel('Ticket price').selectOption(price)
  await page.getByLabel('Tickets in book').fill(size)
  await page.getByLabel('Starting ticket').fill(start)
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)
}

function row(page: Page, game: string, book: string) {
  return page.getByRole('row').filter({ has: page.getByLabel(`Current ticket for game ${game}, book ${book}`) })
}

async function setCurrent(page: Page, game: string, book: string, value: string, via: 'blur' | 'enter') {
  const input = page.getByLabel(`Current ticket for game ${game}, book ${book}`)
  await input.fill(value)
  if (via === 'enter') await input.press('Enter')
  else await input.blur()
}

async function scan(page: Page, barcode: string) {
  await page.getByLabel('Scan barcode').fill(barcode)
  await page.getByLabel('Scan barcode').press('Enter')
}

// A real scanner types into whichever field has focus, then presses Enter
async function scanInto(page: Page, label: string, barcode: string, suffix: 'Enter' | 'Tab' | 'none' = 'Enter') {
  await page.getByLabel(label).focus()
  await page.keyboard.type(barcode)
  if (suffix !== 'none') await page.keyboard.press(suffix)
}

async function expectForm(page: Page, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) await expect(page.getByLabel(label)).toHaveValue(value)
}

async function expectTotals(page: Page, tickets: string, revenue: string) {
  await expect(page.getByTestId('total-tickets')).toHaveText(tickets)
  await expect(page.getByTestId('total-revenue')).toHaveText(revenue)
}

const lucky = { slot: '1', name: 'Lucky 7s', game: '1234', book: '567', price: '$5', size: '150', start: '5' }
const cash = { slot: '2', name: 'Cash Blast', game: '2210', book: '0042', price: '$20', size: '50', start: '1' }

test('starts empty with zero totals', async ({ page }) => {
  await expect(page.getByText('No active books yet')).toBeVisible()
  await expectTotals(page, '0', '$0')
})

test('offers every ticket price', async ({ page }) => {
  await expect(page.getByLabel('Ticket price').locator('option')).toHaveText([
    '$1', '$2', '$5', '$10', '$20', '$30', '$50',
  ])
})

test('slot defaults to the lowest free slot', async ({ page }) => {
  await expect(page.getByLabel('Slot')).toHaveValue('1')
  await addBook(page, lucky)
  await expect(page.getByLabel('Slot')).toHaveValue('2')
  await addBook(page, { ...cash, slot: '5' })
  await expect(page.getByLabel('Slot')).toHaveValue('2')
})

test('books are listed by slot and keep it through reload and replacement', async ({ page }) => {
  await addBook(page, { ...lucky, slot: '5' })
  await addBook(page, { ...cash, slot: '2' })
  await expect(page.getByRole('row').nth(1).getByRole('cell').first()).toHaveText('2')
  await expect(page.getByRole('row').nth(2).getByRole('cell').first()).toHaveText('5')

  await page.getByRole('button', { name: 'New book for game 1234, book 567' }).click()
  const form = page.getByRole('form', { name: 'Replace book 567' })
  await form.getByLabel('New book number').fill('568')
  await form.getByRole('button', { name: 'Replace' }).click()
  await reloadWhenSaved(page)

  await expect(row(page, '1234', '568').getByRole('cell').first()).toHaveText('5')
  await expect(row(page, '2210', '0042').getByRole('cell').first()).toHaveText('2')
  await expect(page.getByLabel('Slot')).toHaveValue('1')
})

test('add form starts new books at ticket 1', async ({ page }) => {
  await expect(page.getByLabel('Starting ticket')).toHaveValue('1')
  await expect(page.getByLabel('Tickets in book')).toHaveValue('')
})

test('adds a book with current ticket equal to the starting ticket', async ({ page }) => {
  await addBook(page, lucky)

  const r = row(page, '1234', '567')
  await expect(r).toContainText('Lucky 7s')
  await expect(r).toContainText('$5')
  await expect(page.getByLabel('Current ticket for game 1234, book 567')).toHaveValue('5')
  await expect(r.getByTestId('sold')).toHaveText('0')
  await expect(r.getByTestId('total')).toHaveText('$0')
  await expect(page.getByLabel('Game name')).toHaveValue('')
  await expect(page.getByLabel('Scan barcode')).toBeFocused()
})

test('rejects incomplete, invalid, and duplicate books', async ({ page }) => {
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)
  await expect(page.getByRole('alert')).toHaveText('Fill in game name, game number, and book number.')

  await addBook(page, { ...lucky, size: '' })
  await expect(page.getByRole('alert')).toHaveText('Tickets in book must be a whole number, 1 or higher.')

  await addBook(page, { ...lucky, start: '151' })
  await expect(page.getByRole('alert')).toHaveText('Starting ticket must be a whole number from 1 to 150.')

  await addBook(page, { ...lucky, slot: '101' })
  await expect(page.getByRole('alert')).toHaveText('Slot must be a whole number from 1 to 100.')

  await addBook(page, lucky)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await addBook(page, { ...cash, slot: '1' })
  await expect(page.getByRole('alert')).toHaveText('Slot 1 is already used by Lucky 7s.')
  await addBook(page, { ...lucky, slot: '3' })
  await expect(page.getByRole('alert')).toHaveText('Game 1234, book 567 is already in the list.')
  await expect(page.getByRole('row')).toHaveCount(2)
})

test('updating current tickets recalculates rows and dashboard', async ({ page }) => {
  await addBook(page, lucky)
  await addBook(page, cash)

  await setCurrent(page, '1234', '567', '30', 'blur')
  await expect(row(page, '1234', '567').getByTestId('sold')).toHaveText('25')
  await expect(row(page, '1234', '567').getByTestId('total')).toHaveText('$125')
  await expectTotals(page, '25', '$125')

  await setCurrent(page, '2210', '0042', '13', 'enter')
  await expect(row(page, '2210', '0042').getByTestId('sold')).toHaveText('12')
  await expect(row(page, '2210', '0042').getByTestId('total')).toHaveText('$240')
  await expectTotals(page, '37', '$365')
})

test('rejects a current ticket below the start and keeps totals', async ({ page }) => {
  await addBook(page, lucky)
  await setCurrent(page, '1234', '567', '10', 'enter')
  await expectTotals(page, '5', '$25')

  for (const value of ['4', 'abc', '']) {
    await setCurrent(page, '1234', '567', value, 'enter')
    await expect(row(page, '1234', '567').getByRole('alert')).toBeVisible()
    await expectTotals(page, '5', '$25')
  }

  await setCurrent(page, '1234', '567', '11', 'enter')
  await expect(row(page, '1234', '567').getByRole('alert')).toHaveCount(0)
  await expectTotals(page, '6', '$30')
})

test('delete asks for confirmation', async ({ page }) => {
  await addBook(page, lucky)
  await addBook(page, cash)
  await setCurrent(page, '2210', '0042', '4', 'enter')
  await expectTotals(page, '3', '$60')

  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('button', { name: 'Delete game 2210, book 0042' }).click()
  await expect(row(page, '2210', '0042')).toHaveCount(1)

  page.once('dialog', (dialog) => {
    expect(dialog.message()).toBe('Delete Cash Blast (game 2210, book 0042)?')
    dialog.accept()
  })
  await page.getByRole('button', { name: 'Delete game 2210, book 0042' }).click()
  await expect(row(page, '2210', '0042')).toHaveCount(0)
  await expect(row(page, '1234', '567')).toHaveCount(1)
  await expectTotals(page, '0', '$0')
})

test('deleting the last book shows the empty state again', async ({ page }) => {
  await addBook(page, lucky)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete game 1234, book 567' }).click()
  await expect(page.getByText('No active books yet')).toBeVisible()
})

test('data survives a reload', async ({ page }) => {
  await addBook(page, lucky)
  await addBook(page, cash)
  await setCurrent(page, '1234', '567', '30', 'enter')
  await setCurrent(page, '2210', '0042', '13', 'enter')

  await reloadWhenSaved(page)

  await expect(page.getByLabel('Current ticket for game 1234, book 567')).toHaveValue('30')
  await expect(page.getByLabel('Current ticket for game 2210, book 0042')).toHaveValue('13')
  await expectTotals(page, '37', '$365')
})

test('new shift moves current tickets to start and clears current', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Start new shift' })).toHaveCount(0)
  await addBook(page, lucky)
  await addBook(page, cash)
  await setCurrent(page, '1234', '567', '30', 'enter')
  await setCurrent(page, '2210', '0042', '13', 'enter')

  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('button', { name: 'Start new shift' }).click()
  await expectTotals(page, '37', '$365')

  page.once('dialog', (dialog) => {
    expect(dialog.message()).toBe(
      'Start a new shift? This shift is saved to Past shifts, and current tickets become the new starting tickets.',
    )
    dialog.accept()
  })
  await page.getByRole('button', { name: 'Start new shift' }).click()

  await expect(row(page, '1234', '567').getByRole('cell').nth(4)).toHaveText('30')
  await expect(row(page, '2210', '0042').getByRole('cell').nth(4)).toHaveText('13')
  await expect(page.getByLabel('Current ticket for game 1234, book 567')).toHaveValue('')
  await expect(page.getByLabel('Current ticket for game 2210, book 0042')).toHaveValue('')
  await expectTotals(page, '0', '$0')

  // Leaving an empty current alone is not an error
  await setCurrent(page, '1234', '567', '', 'enter')
  await expect(page.getByRole('alert')).toHaveCount(0)

  // New shift counts from the new start, and the old start is now too low
  await setCurrent(page, '1234', '567', '25', 'enter')
  await expect(row(page, '1234', '567').getByRole('alert')).toHaveText('Current ticket must be 30 or higher.')
  await setCurrent(page, '1234', '567', '34', 'enter')
  await expect(row(page, '1234', '567').getByTestId('sold')).toHaveText('4')
  await expectTotals(page, '4', '$20')

  await reloadWhenSaved(page)
  await expect(page.getByLabel('Current ticket for game 1234, book 567')).toHaveValue('34')
  await expect(page.getByLabel('Current ticket for game 2210, book 0042')).toHaveValue('')
  await expect(row(page, '2210', '0042').getByRole('cell').nth(4)).toHaveText('13')
  await expectTotals(page, '4', '$20')
})

test('exports the list as a PDF', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Export PDF' })).toHaveCount(0)
  await addBook(page, lucky)
  await setCurrent(page, '1234', '567', '30', 'enter')

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PDF' }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/^main-street-\d{4}-\d{2}-\d{2}-\d{4}\.pdf$/)
  const pdf = readFileSync(await download.path()).toString('latin1')
  expect(pdf.startsWith('%PDF-')).toBe(true)
  for (const text of ['Main Street', 'Exported', 'Slot', 'Lucky 7s', '1234', '567', '$125']) expect(pdf).toContain(text)
})

test('rejects a current ticket past the end of the book', async ({ page }) => {
  await addBook(page, lucky)
  await setCurrent(page, '1234', '567', '152', 'enter')
  await expect(row(page, '1234', '567').getByRole('alert')).toHaveText(
    'Current ticket must be 151 or lower. If this book ran out, use New book.',
  )
  await setCurrent(page, '1234', '567', '151', 'enter')
  await expect(row(page, '1234', '567').getByRole('alert')).toHaveCount(0)
  await expectTotals(page, '146', '$730')
})

test('replaces a sold-out book in the same row', async ({ page }) => {
  await addBook(page, lucky)
  await setCurrent(page, '1234', '567', '30', 'enter')
  await expectTotals(page, '25', '$125')

  const form = page.getByRole('form', { name: 'Replace book 567' })
  await page.getByRole('button', { name: 'New book for game 1234, book 567' }).click()
  await expect(form.getByLabel('New book number')).toBeFocused()
  await expect(form.getByLabel('Starting ticket')).toHaveValue('1')
  await expect(form.getByLabel('Tickets in book')).toHaveValue('150')
  await form.getByRole('button', { name: 'Cancel' }).click()
  await expect(form).toHaveCount(0)
  await expectTotals(page, '25', '$125')

  await page.getByRole('button', { name: 'New book for game 1234, book 567' }).click()
  await form.getByLabel('New book number').fill('567')
  await form.getByRole('button', { name: 'Replace' }).click()
  await expect(form.getByRole('alert')).toHaveText('Game 1234, book 567 is already in the list.')
  await form.getByLabel('New book number').fill('')
  await form.getByLabel('New book number').press('Enter')
  await expect(form.getByRole('alert')).toHaveText('Enter the new book number.')

  await form.getByLabel('New book number').fill('568')
  await form.getByRole('button', { name: 'Replace' }).click()
  await expect(form).toHaveCount(0)

  const r = row(page, '1234', '568')
  await expect(r.getByRole('cell').nth(2)).toHaveText('568+146 from book 567')
  await expect(r.getByRole('cell').nth(4)).toHaveText('1')
  await expect(page.getByLabel('Current ticket for game 1234, book 568')).toHaveValue('')
  await expect(r.getByTestId('sold')).toHaveText('146')
  await expect(r.getByTestId('total')).toHaveText('$730')
  await expectTotals(page, '146', '$730')

  await setCurrent(page, '1234', '568', '12', 'enter')
  await expect(r.getByTestId('sold')).toHaveText('157')
  await expect(r.getByTestId('total')).toHaveText('$785')
  await expectTotals(page, '157', '$785')

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PDF' }).click()
  const pdf = readFileSync(await (await downloadPromise).path()).toString('latin1')
  expect(pdf).toContain('568 \\(+146 from 567\\)')

  await reloadWhenSaved(page)
  await expect(r.getByRole('cell').nth(2)).toHaveText('568+146 from book 567')
  await expectTotals(page, '157', '$785')

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Start new shift' }).click()
  await expect(r.getByRole('cell').nth(2)).toHaveText('568')
  await expect(r.getByRole('cell').nth(4)).toHaveText('12')
  await expect(r.getByTestId('sold')).toHaveText('0')
  await expectTotals(page, '0', '$0')
})

test('scanning a new game fills in game, book, and size', async ({ page }) => {
  await expect(page.getByLabel('Scan barcode')).toBeFocused()
  await scan(page, '8180028140487970')

  await expectForm(page, {
    'Game number': '818',
    'Book number': '002814',
    'Tickets in book': '48',
    'Starting ticket': '1',
    'Game name': '',
    'Scan barcode': '',
  })
  await expect(page.getByLabel('Game name')).toBeFocused()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('row')).toHaveCount(0)

  await page.getByLabel('Game name').fill('Cash Blast')
  await page.getByLabel('Ticket price').selectOption('$10')
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)

  const r = row(page, '818', '002814')
  await expect(r.getByRole('cell').first()).toHaveText('1')
  await expect(r).toContainText('Cash Blast')
  await expect(r).toContainText('$10')
  await expect(page.getByLabel('Scan barcode')).toBeFocused()
  await expect(page.getByLabel('Scan barcode')).toHaveValue('')
})

test('scanning a remembered game fills in everything, even after a reload', async ({ page }) => {
  await scan(page, '8180028140487970')
  await page.getByLabel('Game name').fill('Cash Blast')
  await page.getByLabel('Ticket price').selectOption('$10')
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)

  await scan(page, '8180028150487970')
  await expectForm(page, {
    Slot: '2',
    'Game name': 'Cash Blast',
    'Game number': '818',
    'Book number': '002815',
    'Ticket price': '10',
    'Tickets in book': '48',
    'Starting ticket': '1',
  })
  await expect(page.getByRole('button', { name: 'Add book' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(row(page, '818', '002815').getByRole('cell').first()).toHaveText('2')
  await expect(page.getByLabel('Scan barcode')).toBeFocused()

  await reloadWhenSaved(page)
  await scan(page, '8180028160487970')
  await expectForm(page, { 'Game name': 'Cash Blast', 'Ticket price': '10', 'Book number': '002816' })
})

test('the remembered game follows the latest edits', async ({ page }) => {
  await scan(page, '8180028140487970')
  await page.getByLabel('Game name').fill('Cash Blast')
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)
  await scan(page, '8180028150487970')
  await page.getByLabel('Game name').fill('Cash Blast Deluxe')
  await page.getByLabel('Ticket price').selectOption('$20')
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)

  await scan(page, '8180028160487970')
  await expectForm(page, { 'Game name': 'Cash Blast Deluxe', 'Ticket price': '20' })
})

test('bad and duplicate scans show an error and leave the form alone', async ({ page }) => {
  await scan(page, '8180028140487970')
  await page.getByLabel('Game name').fill('Cash Blast')
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)

  await page.getByLabel('Game name').fill('Typed name')
  await scan(page, '123')
  await expect(page.getByRole('alert')).toHaveText(
    'Couldn\'t read that barcode. The scanner sent "123" (3 digits), but a ticket barcode has at least 12 digits. Scan the ticket again.',
  )
  await expectForm(page, { 'Game name': 'Typed name', 'Game number': '', 'Scan barcode': '' })

  await scan(page, '8180028140487970')
  await expect(page.getByRole('alert')).toHaveText('Game 818, book 002814 is already in slot 1.')
  await expectForm(page, { 'Game name': 'Typed name', 'Game number': '' })
  await expect(page.getByRole('row')).toHaveCount(2)

  await scan(page, '8180028150487970')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expectForm(page, { 'Game name': 'Cash Blast', 'Book number': '002815' })
})

test('a scan into the game name box leaves the name for typing', async ({ page }) => {
  await scanInto(page, 'Game name', '8180028140487970')
  await expectForm(page, {
    'Game name': '',
    'Game number': '818',
    'Book number': '002814',
    'Tickets in book': '48',
  })
  await expect(page.getByLabel('Game name')).toBeFocused()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('row')).toHaveCount(0)

  // A name typed before scanning is kept
  await page.getByLabel('Game name').fill('Cash Blast')
  await scanInto(page, 'Game name', '8180028150487970')
  await expectForm(page, { 'Game name': 'Cash Blast', 'Book number': '002815' })
})

test('a scan into any other box fills the form', async ({ page }) => {
  await scanInto(page, 'Slot', '8180028140487970')
  await expectForm(page, { Slot: '1', 'Game number': '818', 'Book number': '002814', 'Tickets in book': '48' })

  await scanInto(page, 'Book number', '8180028150487970')
  await expectForm(page, { 'Book number': '002815', 'Game number': '818' })
})

test('reads a real 20-digit scan in the add and new book forms', async ({ page }) => {
  await scanInto(page, 'Scan barcode', '78603644602644937767')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expectForm(page, {
    'Scan barcode': '',
    'Game number': '786',
    'Book number': '036446',
    'Tickets in book': '26',
    'Starting ticket': '1',
    'Game name': '',
  })
  await page.getByLabel('Game name').fill('Lucky Cash')
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)

  await page.getByRole('button', { name: 'New book for game 786, book 036446' }).click()
  const form = page.getByRole('form', { name: 'Replace book 036446' })
  await scanInto(page, 'New book number', '78603644702644937767', 'none')
  await expect(form.getByRole('alert')).toHaveCount(0)
  await expect(form.getByLabel('New book number')).toHaveValue('036447')
  await expect(form.getByLabel('Tickets in book')).toHaveValue('26')
  await expect(form.getByRole('button', { name: 'Replace' })).toBeFocused()
})

test('a scan of the wrong length shows what was scanned and fills nothing', async ({ page }) => {
  for (const label of ['Scan barcode', 'Book number']) {
    await scanInto(page, label, '78603644602')
    await expect(page.getByRole('alert')).toContainText('The scanner sent "78603644602" (11 digits)')
    await expectForm(page, { [label]: '', 'Game number': '' })
  }

  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)
  await addBook(page, lucky)
  await page.getByRole('button', { name: 'New book for game 1234, book 567' }).click()
  const form = page.getByRole('form', { name: 'Replace book 567' })
  await scanInto(page, 'New book number', '1234000568', 'none')
  await expect(form.getByRole('alert')).toContainText('The scanner sent "1234000568" (10 digits)')
  await expect(form.getByLabel('New book number')).toHaveValue('')
})

test('scanning a new book mid-shift fills in only its book number and size', async ({ page }) => {
  await scan(page, '8180028140487970')
  await page.getByLabel('Game name').fill('Cash Blast')
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)

  await page.getByRole('button', { name: 'New book for game 818, book 002814' }).click()
  const form = page.getByRole('form', { name: 'Replace book 002814' })
  await expect(form.getByLabel('New book number')).toBeFocused()

  await scanInto(page, 'New book number', '2220000010309999')
  await expect(form.getByRole('alert')).toHaveText('That ticket is from game 222, not game 818.')
  await expect(form.getByLabel('New book number')).toHaveValue('')

  await scanInto(page, 'New book number', '8180028150307970')
  await expect(form.getByRole('alert')).toHaveCount(0)
  await expect(form.getByLabel('New book number')).toHaveValue('002815')
  await expect(form.getByLabel('Tickets in book')).toHaveValue('30')
  await expect(form.getByLabel('Starting ticket')).toHaveValue('1')
  await expect(form.getByRole('button', { name: 'Replace' })).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(form).toHaveCount(0)
  await expect(row(page, '818', '002815').getByRole('cell').nth(2)).toHaveText('002815+48 from book 002814')
})

for (const suffix of ['Tab', 'none'] as const) {
  test(`scans ending with ${suffix} fill in the add and new book forms`, async ({ page }) => {
    await scanInto(page, 'Scan barcode', '8180028140487970', suffix)
    await expectForm(page, { 'Scan barcode': '', 'Game name': '', 'Game number': '818', 'Book number': '002814' })
    await expect(page.getByLabel('Game name')).toBeFocused()

    await page.getByLabel('Game name').fill('Cash Blast')
    await page.getByRole('button', { name: 'Add book' }).click()
    await saved(page)

    // A remembered game moves to Add book without adding it
    await scanInto(page, 'Scan barcode', '8180028160487970', suffix)
    await expect(page.getByRole('button', { name: 'Add book' })).toBeFocused()
    await expect(page.getByRole('row')).toHaveCount(2)

    await page.getByRole('button', { name: 'New book for game 818, book 002814' }).click()
    const form = page.getByRole('form', { name: 'Replace book 002814' })
    await scanInto(page, 'New book number', '8180028150307970', suffix)
    await expect(form.getByLabel('New book number')).toHaveValue('002815')
    await expect(form.getByLabel('Tickets in book')).toHaveValue('30')
    await expect(form.getByRole('button', { name: 'Replace' })).toBeFocused()
    await expect(form.getByRole('alert')).toHaveCount(0)
  })
}

test('a slow scanner ending with Enter does not submit either form', async ({ page }) => {
  const slowScan = async (label: string, barcode: string) => {
    await page.getByLabel(label).focus()
    await page.keyboard.type(barcode, { delay: 150 })
    await page.keyboard.press('Enter')
  }

  await slowScan('Scan barcode', '8180028140487970')
  await expectForm(page, { 'Game number': '818', 'Book number': '002814', 'Game name': '' })
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByLabel('Game name').fill('Cash Blast')
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)

  await slowScan('Scan barcode', '8180028160487970')
  await expect(page.getByRole('button', { name: 'Add book' })).toBeFocused()
  await expect(page.getByRole('row')).toHaveCount(2)

  await page.getByRole('button', { name: 'New book for game 818, book 002814' }).click()
  const form = page.getByRole('form', { name: 'Replace book 002814' })
  await slowScan('New book number', '8180028150307970')
  await expect(form.getByLabel('New book number')).toHaveValue('002815')
  await expect(form.getByRole('button', { name: 'Replace' })).toBeFocused()
  await expect(form).toHaveCount(1)

  // A deliberate Enter after the scan still works
  await page.waitForTimeout(600)
  await page.keyboard.press('Enter')
  await expect(form).toHaveCount(0)
  await expect(row(page, '818', '002815')).toHaveCount(1)
})

test('a barcode remembered as a game name is never filled in', async ({ page, store }) => {
  await saveGameAsAdmin(store.storeId, '786', '78603644602644937767', 10, 26)
  await reloadWhenSaved(page)

  await scanInto(page, 'Scan barcode', '78603644702644937767')
  await expectForm(page, { 'Game name': '', 'Game number': '786', 'Book number': '036447', 'Tickets in book': '26' })
  await expect(page.getByLabel('Game name')).toBeFocused()

  // Once a real name is typed, it is the one remembered
  await page.keyboard.type('Lucky Cash')
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)
  await scanInto(page, 'Scan barcode', '78603644802644937767')
  await expectForm(page, { 'Game name': 'Lucky Cash', 'Book number': '036448' })
})

test('scanning into the game name box of a new game leaves it empty', async ({ page }) => {
  for (const suffix of ['Enter', 'Tab', 'none'] as const) {
    await page.getByLabel('Game name').fill('')
    await scanInto(page, 'Game name', '78603644602644937767', suffix)
    await expectForm(page, { 'Game name': '', 'Game number': '786', 'Book number': '036446' })
    await expect(page.getByRole('alert')).toHaveCount(0)
  }
})

const lucky786 = { slot: '1', name: 'Lucky Cash', game: '786', book: '036446', price: '$10', size: '50', start: '1' }
const current786 = 'Current ticket for game 786, book 036446'

test('scanning into Current sets it to the ticket number', async ({ page }) => {
  await addBook(page, lucky786)
  for (const [suffix, barcode, current, sold] of [
    ['Enter', '78603644602644937767', '26', '25'],
    ['Tab', '78603644603044937767', '30', '29'],
    ['none', '78603644603544937767', '35', '34'],
  ] as const) {
    await scanInto(page, current786, barcode, suffix)
    await expect(page.getByLabel(current786)).toHaveValue(current)
    await expect(page.getByLabel(current786)).toBeFocused()
    await expect(row(page, '786', '036446').getByTestId('sold')).toHaveText(sold)
    await expect(page.getByRole('alert')).toHaveCount(0)
  }
  await expectTotals(page, '34', '$340')

  await reloadWhenSaved(page)
  await expect(page.getByLabel(current786)).toHaveValue('35')
})

test('scanning a different book or a misread into Current keeps the saved value', async ({ page }) => {
  await addBook(page, lucky786)
  await scanInto(page, current786, '78603644602644937767')
  await expect(page.getByLabel(current786)).toHaveValue('26')

  await scanInto(page, current786, '78603644702644937767')
  await expect(row(page, '786', '036446').getByRole('alert')).toHaveText(
    'That ticket is from game 786, book 036447, not this book.',
  )
  await expect(page.getByLabel(current786)).toHaveValue('26')

  await scanInto(page, current786, '78603644602', 'none')
  await expect(row(page, '786', '036446').getByRole('alert')).toContainText('The scanner sent "78603644602" (11 digits)')
  await expect(page.getByLabel(current786)).toHaveValue('26')
  await expectTotals(page, '25', '$250')
})

test('scanning a ticket below Start into Current shows the usual error', async ({ page }) => {
  await addBook(page, { ...lucky786, start: '10' })
  await scanInto(page, current786, '78603644600544937767')
  await expect(row(page, '786', '036446').getByRole('alert')).toHaveText('Current ticket must be 10 or higher.')
  await expectTotals(page, '0', '$0')

  // Typing a number by hand still works
  await setCurrent(page, '786', '036446', '12', 'enter')
  await expect(row(page, '786', '036446').getByRole('alert')).toHaveCount(0)
  await expectTotals(page, '2', '$20')
})

const shiftBooks = [
  { ...lucky786, slot: '1', book: '036446' },
  { ...lucky786, slot: '2', book: '036447' },
  { ...lucky786, slot: '5', book: '036448' },
]
const currentOf = (book: string) => `Current ticket for game 786, book ${book}`

for (const suffix of ['Enter', 'Tab', 'none'] as const) {
  test(`each successful scan into Current moves to the next slot (${suffix})`, async ({ page }) => {
    for (const book of shiftBooks) await addBook(page, book)

    await scanInto(page, currentOf('036446'), '78603644601044937767', suffix)
    await expect(page.getByLabel(currentOf('036447'))).toBeFocused()
    await page.keyboard.type('78603644702044937767')
    if (suffix !== 'none') await page.keyboard.press(suffix)
    await expect(page.getByLabel(currentOf('036448'))).toBeFocused()
    await page.keyboard.type('78603644803044937767')
    if (suffix !== 'none') await page.keyboard.press(suffix)

    // The last row keeps the cursor
    await expect(page.getByLabel(currentOf('036448'))).toHaveValue('30')
    await expect(page.getByLabel(currentOf('036448'))).toBeFocused()
    await expect(page.getByLabel(currentOf('036446'))).toHaveValue('10')
    await expect(page.getByLabel(currentOf('036447'))).toHaveValue('20')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expectTotals(page, '57', '$570')
  })
}

test('a scan into Current that fails keeps the cursor in the same box', async ({ page }) => {
  for (const book of shiftBooks) await addBook(page, { ...book, start: '5' })
  const first = page.getByLabel(currentOf('036446'))

  for (const [barcode, suffix, error] of [
    ['78603644701044937767', 'Enter', 'That ticket is from game 786, book 036447, not this book.'],
    ['78603644601', 'none', 'The scanner sent "78603644601" (11 digits)'],
    ['78603644600344937767', 'Enter', 'Current ticket must be 5 or higher.'],
  ] as const) {
    await scanInto(page, currentOf('036446'), barcode, suffix)
    await expect(row(page, '786', '036446').getByRole('alert')).toContainText(error)
    await expect(first).toBeFocused()
  }
  await expectTotals(page, '0', '$0')

  // Typing a number by hand saves and leaves the box without jumping to the next row
  await first.fill('9')
  await first.press('Enter')
  await expect(row(page, '786', '036446').getByRole('alert')).toHaveCount(0)
  await expect(first).not.toBeFocused()
  await expect(page.getByLabel(currentOf('036447'))).not.toBeFocused()
  await expectTotals(page, '4', '$40')
})
