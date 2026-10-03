import { test, expect, type Page } from '@playwright/test'
import { PASSWORD, createLogin, createStore, idToken, openStore, readAs, saved, signIn, type Login } from './fixtures.ts'

async function addBook(page: Page, slot: string, name: string, book: string) {
  await page.getByLabel('Slot').fill(slot)
  await page.getByLabel('Game name').fill(name)
  await page.getByLabel('Game number').fill('786')
  await page.getByLabel('Book number').fill(book)
  await page.getByLabel('Tickets in book').fill('50')
  await page.getByRole('button', { name: 'Add book' }).click()
}

const currentOf = (page: Page, book: string) => page.getByLabel(`Current ticket for game 786, book ${book}`)

test('a wrong password is rejected and signing out returns to sign-in', async ({ page }) => {
  const clerk = await createLogin('clerk')
  await createStore('Main Street', [clerk])

  await page.goto('/')
  await page.getByLabel('Email').fill(clerk.email)
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toHaveText('Wrong email or password.')

  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Main Street' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Switch store' })).toHaveCount(0)

  // Staying signed in across a reload
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Main Street' })).toBeVisible()

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})

test('a login without a store is told so', async ({ page }) => {
  await signIn(page, await createLogin('nobody'))
  await expect(page.getByText("This login isn't linked to a store yet.")).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})

test('each store sees only its own books and the owner sees both', async ({ browser }) => {
  const [clerkA, clerkB, owner] = await Promise.all([createLogin('a'), createLogin('b'), createLogin('owner')])
  const storeA = await createStore('Main Street', [clerkA, owner])
  const storeB = await createStore('Oak Avenue', [clerkB, owner])

  const pageA = await (await browser.newContext()).newPage()
  await openStore(pageA, clerkA)
  await expect(pageA.getByRole('heading', { name: 'Main Street' })).toBeVisible()
  await addBook(pageA, '7', 'Lucky Cash', '036446')
  await saved(pageA)

  const pageB = await (await browser.newContext()).newPage()
  await openStore(pageB, clerkB)
  await expect(pageB.getByRole('heading', { name: 'Oak Avenue' })).toBeVisible()
  await expect(pageB.getByText('No active books yet')).toBeVisible()
  // Slot 7 is free in the other store and can hold a different book
  await addBook(pageB, '7', 'Gold Rush', '099999')
  await saved(pageB)
  await expect(pageB.getByRole('row').filter({ hasText: 'Gold Rush' })).toHaveCount(1)
  await expect(pageB.getByText('Lucky Cash')).toHaveCount(0)

  // The owner picks a store, then switches to the other
  const ownerPage = await (await browser.newContext()).newPage()
  await signIn(ownerPage, owner)
  await expect(ownerPage.getByRole('heading', { name: 'Choose a store' })).toBeVisible()
  await ownerPage.getByRole('button', { name: 'Oak Avenue' }).click()
  await expect(ownerPage.getByRole('heading', { name: 'Oak Avenue' })).toBeVisible()
  await expect(ownerPage.getByRole('row').filter({ hasText: 'Gold Rush' })).toContainText('7')
  await expect(ownerPage.getByText('Lucky Cash')).toHaveCount(0)

  await ownerPage.getByRole('button', { name: 'Switch store' }).click()
  await ownerPage.getByRole('button', { name: 'Main Street' }).click()
  await expect(ownerPage.getByRole('heading', { name: 'Main Street' })).toBeVisible()
  await expect(ownerPage.getByRole('row').filter({ hasText: 'Lucky Cash' })).toContainText('7')
  await expect(ownerPage.getByText('Gold Rush')).toHaveCount(0)

  // The database itself refuses another store's data, whatever the app does
  expect(await readAs(clerkA, `stores/${storeA}/books/7`)).toBe(200)
  expect(await readAs(clerkA, `stores/${storeB}/books/7`)).toBe(403)
  expect(await readAs(clerkB, `stores/${storeA}`)).toBe(403)
  expect(await readAs(owner, `stores/${storeB}/books/7`)).toBe(200)
})

test('a store login cannot write to another store', async () => {
  const [clerkA, clerkB] = await Promise.all([createLogin('a'), createLogin('b')])
  await createStore('Main Street', [clerkA])
  const storeB = await createStore('Oak Avenue', [clerkB])
  const response = await fetch(
    `http://127.0.0.1:8080/v1/projects/demo-scratchoff/databases/(default)/documents/stores/${storeB}/books/1`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${await idToken(clerkA)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { gameName: { stringValue: 'Sneaky' } } }),
    },
  )
  expect(response.status).toBe(403)
})

async function twoDevices(browser: import('@playwright/test').Browser): Promise<[Page, Page, Login]> {
  const clerk = await createLogin('clerk')
  await createStore('Main Street', [clerk])
  const first = await (await browser.newContext()).newPage()
  const second = await (await browser.newContext()).newPage()
  await openStore(first, clerk)
  await openStore(second, clerk)
  return [first, second, clerk]
}

test('changes on one device appear on another without reloading', async ({ browser }) => {
  const [first, second] = await twoDevices(browser)

  await addBook(first, '1', 'Lucky Cash', '036446')
  await expect(currentOf(second, '036446')).toHaveValue('1')

  // A scan into Current on the second device shows on the first
  await currentOf(second, '036446').focus()
  await second.keyboard.type('78603644602644937767')
  await second.keyboard.press('Enter')
  await expect(currentOf(first, '036446')).toHaveValue('26')
  await expect(first.getByTestId('total-tickets')).toHaveText('25')
})

test('a device keeps working offline and catches up when back online', async ({ browser }) => {
  const [first, second] = await twoDevices(browser)
  await first.context().setOffline(true)

  await addBook(first, '3', 'Lucky Cash', '036446')
  await expect(currentOf(first, '036446')).toHaveValue('1')
  await currentOf(first, '036446').fill('11')
  await currentOf(first, '036446').press('Enter')
  await expect(first.getByTestId('total-tickets')).toHaveText('10')

  // Nothing has reached the other device yet
  await second.waitForTimeout(1000)
  await expect(second.getByText('No active books yet')).toBeVisible()

  await first.context().setOffline(false)
  await expect(currentOf(second, '036446')).toHaveValue('11', { timeout: 15_000 })
  await expect(second.getByTestId('total-tickets')).toHaveText('10')
})

test('two devices adding the same slot keeps the first book and warns the second', async ({ browser }) => {
  const [first, second] = await twoDevices(browser)
  // The second device is offline, so it can't know about the first device's book yet
  await second.context().setOffline(true)
  await addBook(first, '5', 'Lucky Cash', '036446')
  await saved(first)
  await addBook(second, '5', 'Gold Rush', '099999')
  await second.context().setOffline(false)

  await expect(second.getByRole('alert')).toHaveText(
    'Slot 5 was just used on another device. Add this book to a different slot.',
    { timeout: 15_000 },
  )
  await expect(second.getByRole('row').filter({ hasText: 'Lucky Cash' })).toHaveCount(1)
  await expect(second.getByText('Gold Rush')).toHaveCount(0)
  await expect(first.getByText('Gold Rush')).toHaveCount(0)
})

test('books saved in this browser before can be uploaded to the store', async ({ browser }) => {
  const [first, second] = await twoDevices(browser)
  await first.evaluate(() =>
    localStorage.setItem(
      'scratchoff-books:v1',
      JSON.stringify([
        { id: 'old-id', gameName: 'Lucky Cash', gameNumber: '786', ticketPrice: 10, bookNumber: '036446',
          startingTicketNumber: 1, currentTicketNumber: 9 },
      ]),
    ),
  )
  await first.evaluate(() =>
    localStorage.setItem(
      'scratchoff-games:v1',
      JSON.stringify({ '786': { gameName: 'Lucky Cash', ticketPrice: 10, bookSize: 50 } }),
    ),
  )
  await first.reload()

  await expect(first.getByText('This device has 1 book saved from before.')).toBeVisible()
  await first.getByRole('button', { name: 'Upload them to Main Street' }).click()
  await expect(first.getByText('saved from before')).toHaveCount(0)
  await expect(currentOf(first, '036446')).toHaveValue('9')
  expect(await first.evaluate(() => localStorage.getItem('scratchoff-books:v1'))).toBeNull()

  // It reached the database: the other device sees it, and the remembered game fills in there
  await expect(currentOf(second, '036446')).toHaveValue('9')
  await second.getByLabel('Scan barcode').fill('78603644702644937767')
  await second.getByLabel('Scan barcode').press('Enter')
  await expect(second.getByLabel('Game name')).toHaveValue('Lucky Cash')
})
