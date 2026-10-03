import { test, expect } from '@playwright/test'
import { PREVIEW_PORT } from '../playwright.config.ts'

test.use({ baseURL: `http://localhost:${PREVIEW_PORT}` })

test('the built app can be installed and opens offline', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest).toMatchObject({ name: 'Scratch-off books', display: 'standalone', start_url: '/' })
  for (const icon of manifest.icons) expect((await request.get(`/${icon.src}`)).ok()).toBe(true)
  expect((await request.get('/apple-touch-icon.png')).ok()).toBe(true)

  await page.goto('/')
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/manifest.webmanifest')
  // The service worker installs and takes control, which is what lets the app open without internet
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await page.context().setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})
