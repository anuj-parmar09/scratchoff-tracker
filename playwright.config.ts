import { defineConfig, devices } from '@playwright/test'

// A port of its own, so a dev server already running on 5173 against real Firebase is never reused
const PORT = 5174
export const PREVIEW_PORT = 5175

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: `http://localhost:${PORT}` },
  // Playwright's WebKit (the Safari engine) no longer supports macOS 14, which this project is developed on,
  // so Safari, iPhone, and iPad are checked by hand on real devices
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // npm run test:e2e starts the Firebase emulators around this run, then shuts them down
  webServer: [
    {
      command: `vite --mode emulator --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
    },
    {
      // The production build, for checking the app can be installed (pwa.spec.ts)
      command: `vite build --mode emulator --outDir dist-test && vite preview --mode emulator --outDir dist-test --port ${PREVIEW_PORT} --strictPort`,
      url: `http://localhost:${PREVIEW_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})
