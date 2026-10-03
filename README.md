# Scratch-off tracker

Tracks scratch-off books, tickets sold, and revenue for each shift, across stores. Books are stored in Firebase and stay in sync on every signed-in device. Each store login sees only its own store, and the owner login can open every store.

Requires Node 22.18 or later and Java (for the local Firebase emulators).

## Develop and test

```
npm install
npm run dev:local   # app at http://localhost:5173 against local Firebase emulators
npm test            # unit tests
npx playwright install chromium
npm run test:e2e    # browser tests against the emulators
```

`npm run dev:local` creates demo logins `store-a@demo.local`, `store-b@demo.local`, and `owner@demo.local` (password `password1`). The local data is discarded when it stops. `npm run dev` runs against the real project in `.env.local`.

## Set up Firebase (once)

1. Create a project at console.firebase.google.com, add a **Web app**, and copy its config into `.env.local`:
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
2. **Authentication** → enable Email/Password, then add one user per store and one for the owner.
3. **Firestore Database** → create it. For each store, add a document in a `stores` collection:
   - `name` (string): the store's name;
   - `members` (array of strings): the user UIDs that can open it, which are that store's login and the owner.
4. `npx firebase login`, then `npx firebase use --add` to pick the project.

## Deploy

```
npm run deploy   # builds, then publishes the app and the database rules
```

Installed apps pick up the new version the next time they are opened.

## Install the app

- **Windows, Mac, Android**: open the app's address in Chrome or Edge, and choose **Install** (the address bar icon, or the menu).
- **Mac Safari**: File → Add to Dock.
- **iPhone, iPad**: open it in Safari, tap Share → Add to Home Screen.
