# Plan

Tickets Sold = Current - Starting (rolls count up; Current is the next unsold ticket), plus every ticket
from Starting to the end of any book that sold out and was replaced this shift.
Scratch-off Total = Tickets Sold * Ticket Price. Dashboard sums both across all books.

## Phase 1: Scaffolding

- [x] package.json with scripts: dev, dev:local, build, preview, deploy, test, test:e2e
- [x] Vite 8 + React 19 + TypeScript 6 config, single tsconfig
- [x] index.html, src/main.tsx, src/index.css
- [x] .gitignore covers node_modules, dist, Playwright output, local env files
- [x] Minimal README covering development, Firebase setup, deploy, and install

## Phase 2: Domain logic (src/book.ts)

- [x] ScratchOffBook type; TicketPrice limited to 1, 2, 5, 10, 20, 30, 50
- [x] Each book sits in a slot from 1 to 100, which is also its id; new books default to the lowest free slot
- [x] Books track their size (tickets 1 to bookSize) and the books that ended this shift
- [x] ticketsSold, ticketsLeft, bookTotal, totals, formatDollars
- [x] validateNewBook: slot free and in range, required fields, size and start within the book, unique game + book
- [x] validateCurrent: whole number from the starting ticket through one past the end of the book
- [x] validateReplacement: new book number, size, and start; covers books saved before sizes were tracked
- [x] Remembered games (name, price, size by game number) fill in later books; names that are barcodes are dropped
- [x] Unit tests cover every function and every validation branch

## Phase 3: State (src/booksReducer.ts, src/shifts.ts)

- [x] booksReducer handles add, updateCurrent, replace, delete, and newShift
- [x] replace counts the rest of the sold-out book as sold and starts the new book in the same slot
- [x] newShift moves Current to Starting, empties Current, and clears ended books
- [x] Reducer never mutates state; diffBooks returns only the books an action changed
- [x] shiftsToDelete keeps the newest 30 saved shifts

## Phase 4: Barcode scanning (src/barcode.ts, src/useBarcodeScanner.ts)

- [x] parseBarcode reads game (3 digits), book (6), and ticket (3), ignoring however many digits follow
- [x] Scans into the add form fill in game, book, and size (and everything else for a remembered game)
- [x] Scans into the new book form fill in only the book number and size
- [x] Scans into Current set the ticket number for the matching book and move to the next slot
- [x] Misreads and scans of other books show what was scanned and change nothing
- [x] Works with scanners that end with Enter, Tab, or nothing, and slow scanners never submit a form

## Phase 5: Firebase (src/firebase.ts, src/storage.ts, firestore.rules)

- [x] Email/password sign-in; one login per store and an owner login that can open every store
- [x] Store picker when a login has more than one store; a login with no store is told so
- [x] Books, games, and shifts stored per store in Firestore and synced live across devices
- [x] Works offline and catches up when back online
- [x] Security rules: only a store's members can read or write it; saved shifts can never be changed
- [x] Two devices adding to the same slot keep the first book and warn the second (addId)
- [x] Books saved in this browser by the earlier localStorage version can be uploaded to a store once

## Phase 6: UI

- [x] Dashboard shows store name, Total Tickets Sold, and Total Revenue, with switch store and sign out
- [x] Add book form with price dropdown, slot, book size, and inline error message
- [x] Book list ordered by slot, with inline Current Ticket field that saves on Enter or blur and shows errors
- [x] New book per row to replace a sold-out book mid-shift
- [x] Delete per book with confirmation (native confirm dialog)
- [x] Start new shift saves the finished shift and starts the next one in one batch
- [x] Export the current list, or any of the last 30 shifts, as a PDF with totals
- [x] Empty state tells the user what to do
- [x] Usable on a phone-width screen (table scrolls sideways inside its box)
- [x] Installable app (PWA) that opens offline and picks up new versions on next open

## Phase 7: Integration tests (Playwright against Firebase emulators)

- [x] Books: add, validate, update Current, replace, delete, new shift, PDF export, data survives reload
- [x] Scanning: add form, new book form, and Current, including misreads and every scanner ending
- [x] Stores: sign-in, store isolation, owner access, cross-store writes rejected, live sync, offline, slot conflicts, legacy upload
- [x] Shifts: saved with date, time, and totals; only the newest 30 kept; belong to their store and cannot be changed
- [x] PWA: built app installs and opens offline
- [x] All pass: 73 unit tests, 50 browser tests

## Out of scope

Settling books with the lottery, editing a saved shift, managing stores and logins from inside the app
(done in the Firebase console).
