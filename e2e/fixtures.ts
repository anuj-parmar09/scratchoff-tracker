import { test as base, expect, type Page } from '@playwright/test'

// Helpers for the local Firebase emulators, which `npm run test:e2e` starts with the demo project
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
const FIRESTORE = 'http://127.0.0.1:8080/v1/projects/demo-scratchoff/databases/(default)/documents'
// The emulator lets this token bypass the security rules, for setting up test data
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
export const PASSWORD = 'password1'

export type Login = { email: string; uid: string }

export function uniqueId() {
  return crypto.randomUUID().slice(0, 8)
}

export async function createLogin(name: string): Promise<Login> {
  const email = `${name}-${uniqueId()}@test.local`
  const response = await fetch(`${AUTH}/accounts:signUp?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  })
  return { email, uid: (await response.json()).localId }
}

/** An ID token for calling Firestore as this login, so the security rules apply. */
export async function idToken(login: Login): Promise<string> {
  const response = await fetch(`${AUTH}/accounts:signInWithPassword?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: login.email, password: PASSWORD, returnSecureToken: true }),
  })
  return (await response.json()).idToken
}

export async function createStore(name: string, members: Login[]): Promise<string> {
  const storeId = `store-${uniqueId()}`
  await fetch(`${FIRESTORE}/stores/${storeId}`, {
    method: 'PATCH',
    headers: ADMIN,
    body: JSON.stringify({
      fields: {
        name: { stringValue: name },
        members: { arrayValue: { values: members.map((m) => ({ stringValue: m.uid })) } },
      },
    }),
  })
  return storeId
}

export async function saveGameAsAdmin(storeId: string, gameNumber: string, gameName: string, ticketPrice: number, bookSize: number) {
  await fetch(`${FIRESTORE}/stores/${storeId}/games/${gameNumber}`, {
    method: 'PATCH',
    headers: ADMIN,
    body: JSON.stringify({
      fields: {
        gameName: { stringValue: gameName },
        ticketPrice: { integerValue: String(ticketPrice) },
        bookSize: { integerValue: String(bookSize) },
      },
    }),
  })
}

/** Saves `count` shifts with ids old-01, old-02, … where old-01 is the oldest, a day apart. */
export async function seedShifts(storeId: string, count: number) {
  const day = 24 * 60 * 60 * 1000
  for (let i = 1; i <= count; i++) {
    const id = `old-${String(i).padStart(2, '0')}`
    await fetch(`${FIRESTORE}/stores/${storeId}/shifts/${id}`, {
      method: 'PATCH',
      headers: ADMIN,
      body: JSON.stringify({
        fields: {
          endedAt: { integerValue: String(Date.now() - (count + 1 - i) * day) },
          books: { arrayValue: { values: [] } },
        },
      }),
    })
  }
}

export async function shiftIds(storeId: string): Promise<string[]> {
  const response = await fetch(`${FIRESTORE}/stores/${storeId}/shifts?pageSize=100`, { headers: ADMIN })
  const { documents = [] } = await response.json()
  return documents.map((d: { name: string }) => d.name.split('/').at(-1))
}

/** Reads a store document path as this login. Returns the HTTP status: 200 allowed, 403 denied. */
export async function readAs(login: Login, path: string): Promise<number> {
  const response = await fetch(`${FIRESTORE}/${path}`, { headers: { Authorization: `Bearer ${await idToken(login)}` } })
  return response.status
}

/**
 * Waits until every save has reached the database. Tests act within milliseconds, faster than the
 * moment it takes a saved book or game to come back to the screen, which a person never notices.
 */
export async function saved(page: Page) {
  await page.evaluate(() => (window as unknown as { waitForSaves: () => Promise<void> }).waitForSaves())
}

export async function reloadWhenSaved(page: Page) {
  await saved(page)
  await page.reload()
}

export async function signIn(page: Page, login: Login) {
  await page.goto('/')
  await page.getByLabel('Email').fill(login.email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

export async function openStore(page: Page, login: Login) {
  await signIn(page, login)
  await expect(page.getByRole('heading', { name: 'Add a book' })).toBeVisible()
}

/** Every test in books.spec.ts runs signed in to a fresh store of its own. */
export const test = base.extend<{ store: { login: Login; storeId: string } }>({
  store: [
    async ({ page }, use) => {
      const login = await createLogin('clerk')
      const storeId = await createStore('Main Street', [login])
      await openStore(page, login)
      await use({ login, storeId })
    },
    { auto: true },
  ],
})

export { expect }
