import { readFileSync } from 'node:fs'
import { test as base, type Browser, type Page } from '@playwright/test'
import {
  createLogin,
  createStore,
  expect,
  idToken,
  openStore,
  readAs,
  saved,
  seedShifts,
  shiftIds,
  test,
} from './fixtures.ts'

const SAVED_AT = /^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M$/

async function addBook(page: Page, slot: string, book: string, start = '5') {
  await page.getByLabel('Slot').fill(slot)
  await page.getByLabel('Game name').fill('Lucky Cash')
  await page.getByLabel('Game number').fill('786')
  await page.getByLabel('Book number').fill(book)
  await page.getByLabel('Ticket price').selectOption('$5')
  await page.getByLabel('Tickets in book').fill('150')
  await page.getByLabel('Starting ticket').fill(start)
  await page.getByRole('button', { name: 'Add book' }).click()
  await saved(page)
}

async function setCurrent(page: Page, book: string, value: string) {
  const input = page.getByLabel(`Current ticket for game 786, book ${book}`)
  await input.fill(value)
  await input.press('Enter')
}

async function startNewShift(page: Page) {
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Start new shift' }).click()
}

function pastShifts(page: Page) {
  return page.locator('details.past-shifts')
}

async function openPastShifts(page: Page) {
  const details = pastShifts(page)
  if (!(await details.evaluate((el: HTMLDetailsElement) => el.open))) await details.locator('summary').click()
  return details
}

test('starting a new shift saves the finished one with its date, time, and totals', async ({ page }) => {
  await expect(pastShifts(page).locator('summary')).toHaveText('Past shifts (0)')
  await addBook(page, '1', '036446')
  await addBook(page, '2', '036447')
  await setCurrent(page, '036446', '30')
  await setCurrent(page, '036447', '9')
  await saved(page)
  await startNewShift(page)

  const details = await openPastShifts(page)
  await expect(details.locator('summary')).toHaveText('Past shifts (1)')
  const shift = details.locator('tbody tr')
  await expect(shift).toHaveCount(1)
  await expect(shift.getByRole('cell').nth(0)).toHaveText(SAVED_AT)
  await expect(shift.getByRole('cell').nth(1)).toHaveText('29')
  await expect(shift.getByRole('cell').nth(2)).toHaveText('$145')

  // The live books rolled over, while the saved shift kept its numbers
  await expect(page.getByTestId('total-tickets')).toHaveText('0')
  await expect(page.getByLabel('Current ticket for game 786, book 036446')).toHaveValue('')

  const downloadPromise = page.waitForEvent('download')
  await shift.getByRole('button', { name: /Export PDF for shift saved/ }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^main-street-shift-\d{4}-\d{2}-\d{2}-\d{4}\.pdf$/)
  const pdf = readFileSync(await download.path()).toString('latin1')
  for (const text of ['Main Street - shift report', 'Saved ', 'Lucky Cash', '036446', '$125', '$20', '$145']) {
    expect(pdf).toContain(text)
  }
})

test('only the newest 30 shifts are kept', async ({ page, store }) => {
  await seedShifts(store.storeId, 30)
  await page.reload()
  await expect(pastShifts(page).locator('summary')).toHaveText('Past shifts (30)')

  await addBook(page, '1', '036446')
  await startNewShift(page)

  // Wait for the oldest to be deleted, then check exactly the newest 30 remain
  await expect.poll(() => shiftIds(store.storeId)).not.toContain('old-01')
  const ids = await shiftIds(store.storeId)
  expect(ids).toHaveLength(30)
  expect(ids).toContain('old-02')
  expect(ids.filter((id) => !id.startsWith('old-'))).toHaveLength(1)

  const details = await openPastShifts(page)
  await expect(details.locator('summary')).toHaveText('Past shifts (30)')
  // The newest shift is listed first
  await expect(details.locator('tbody tr').first().getByRole('cell').nth(1)).toHaveText('0')
})

test('saved shifts belong to their store and cannot be changed', async ({ store }) => {
  await seedShifts(store.storeId, 1)
  const other = await createLogin('other')
  await createStore('Oak Avenue', [other])
  expect(await readAs(other, `stores/${store.storeId}/shifts/old-01`)).toBe(403)
  expect(await readAs(store.login, `stores/${store.storeId}/shifts/old-01`)).toBe(200)

  const edit = await fetch(
    `http://127.0.0.1:8080/v1/projects/demo-scratchoff/databases/(default)/documents/stores/${store.storeId}/shifts/old-01`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${await idToken(store.login)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { endedAt: { integerValue: '1' } } }),
    },
  )
  expect(edit.status).toBe(403)
})

async function twoDevices(browser: Browser): Promise<[Page, Page]> {
  const clerk = await createLogin('clerk')
  await createStore('Main Street', [clerk])
  const first = await (await browser.newContext()).newPage()
  const second = await (await browser.newContext()).newPage()
  await openStore(first, clerk)
  await openStore(second, clerk)
  return [first, second]
}

base('a shift saved offline shows at once and reaches other devices when back online', async ({ browser }) => {
  const [first, second] = await twoDevices(browser)
  await addBook(first, '1', '036446')
  await expect(second.getByLabel('Current ticket for game 786, book 036446')).toHaveValue('5')

  await first.context().setOffline(true)
  await setCurrent(first, '036446', '25')
  await startNewShift(first)
  await expect(pastShifts(first).locator('summary')).toHaveText('Past shifts (1)')
  await expect(pastShifts(second).locator('summary')).toHaveText('Past shifts (0)')

  await first.context().setOffline(false)
  await expect(pastShifts(second).locator('summary')).toHaveText('Past shifts (1)', { timeout: 15_000 })
  const details = await openPastShifts(second)
  await expect(details.locator('tbody tr').getByRole('cell').nth(1)).toHaveText('20')
  await expect(second.getByLabel('Current ticket for game 786, book 036446')).toHaveValue('')
})
