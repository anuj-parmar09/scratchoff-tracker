import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

type Book = { name: string; game: string; book: string; price: string; start: string }

async function addBook(page: Page, { name, game, book, price, start }: Book) {
  await page.getByLabel('Game name').fill(name)
  await page.getByLabel('Game number').fill(game)
  await page.getByLabel('Book number').fill(book)
  await page.getByLabel('Ticket price').selectOption(price)
  await page.getByLabel('Starting ticket').fill(start)
  await page.getByRole('button', { name: 'Add book' }).click()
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

async function expectTotals(page: Page, tickets: string, revenue: string) {
  await expect(page.getByTestId('total-tickets')).toHaveText(tickets)
  await expect(page.getByTestId('total-revenue')).toHaveText(revenue)
}

const lucky = { name: 'Lucky 7s', game: '1234', book: '567', price: '$5', start: '5' }
const cash = { name: 'Cash Blast', game: '2210', book: '0042', price: '$20', start: '0' }

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('starts empty with zero totals', async ({ page }) => {
  await expect(page.getByText('No active books yet')).toBeVisible()
  await expectTotals(page, '0', '$0')
})

test('offers every ticket price', async ({ page }) => {
  await expect(page.getByLabel('Ticket price').locator('option')).toHaveText([
    '$1', '$2', '$5', '$10', '$20', '$30', '$50',
  ])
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
  await expect(page.getByLabel('Game name')).toBeFocused()
})

test('rejects incomplete, invalid, and duplicate books', async ({ page }) => {
  await page.getByRole('button', { name: 'Add book' }).click()
  await expect(page.getByRole('alert')).toHaveText('Fill in game name, game number, and book number.')

  await addBook(page, { ...lucky, start: '-1' })
  await expect(page.getByRole('alert')).toHaveText('Starting ticket number must be a whole number, 0 or higher.')

  await addBook(page, lucky)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await addBook(page, lucky)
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

  await setCurrent(page, '2210', '0042', '12', 'enter')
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
  await setCurrent(page, '2210', '0042', '3', 'enter')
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
  await setCurrent(page, '2210', '0042', '12', 'enter')

  await page.reload()

  await expect(page.getByLabel('Current ticket for game 1234, book 567')).toHaveValue('30')
  await expect(page.getByLabel('Current ticket for game 2210, book 0042')).toHaveValue('12')
  await expectTotals(page, '37', '$365')
})

test('new shift moves current tickets to start and clears current', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Start new shift' })).toHaveCount(0)
  await addBook(page, lucky)
  await addBook(page, cash)
  await setCurrent(page, '1234', '567', '30', 'enter')
  await setCurrent(page, '2210', '0042', '12', 'enter')

  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('button', { name: 'Start new shift' }).click()
  await expectTotals(page, '37', '$365')

  page.once('dialog', (dialog) => {
    expect(dialog.message()).toBe('Start a new shift? Current tickets become the new starting tickets.')
    dialog.accept()
  })
  await page.getByRole('button', { name: 'Start new shift' }).click()

  await expect(row(page, '1234', '567').getByRole('cell').nth(3)).toHaveText('30')
  await expect(row(page, '2210', '0042').getByRole('cell').nth(3)).toHaveText('12')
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

  await page.reload()
  await expect(page.getByLabel('Current ticket for game 1234, book 567')).toHaveValue('34')
  await expect(page.getByLabel('Current ticket for game 2210, book 0042')).toHaveValue('')
  await expect(row(page, '2210', '0042').getByRole('cell').nth(3)).toHaveText('12')
  await expectTotals(page, '4', '$20')
})

test('exports the list as a PDF', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Export PDF' })).toHaveCount(0)
  await addBook(page, lucky)
  await setCurrent(page, '1234', '567', '30', 'enter')

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PDF' }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toMatch(/^scratchoff-books-\d{4}-\d{2}-\d{2}\.pdf$/)
  const pdf = readFileSync(await download.path()).toString('latin1')
  expect(pdf.startsWith('%PDF-')).toBe(true)
  for (const text of ['Scratch-off books', 'Lucky 7s', '1234', '567', '$125']) expect(pdf).toContain(text)
})
