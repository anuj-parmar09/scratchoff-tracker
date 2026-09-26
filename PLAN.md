# Plan

Tickets Sold = Current - Starting (rolls count up; Current is the next unsold ticket).
Scratch-off Total = Tickets Sold * Ticket Price. Dashboard sums both across all books.

## Phase 1: Scaffolding

- [x] package.json with scripts: dev, build, preview, test, test:e2e
- [x] Vite 8 + React 19 + TypeScript 6 config, single tsconfig
- [x] index.html, src/main.tsx, src/index.css
- [x] .gitignore covers node_modules, dist, Playwright output
- [x] Minimal README

## Phase 2: Domain logic (src/book.ts)

- [x] ScratchOffBook type; TicketPrice limited to 1, 2, 5, 10, 20, 30, 50
- [x] ticketsSold, bookTotal, totals, formatDollars
- [x] validateNewBook: required fields, whole starting number >= 0, unique game + book
- [x] validateCurrent: whole number >= starting number
- [x] Unit tests cover every function and every validation branch; all pass

## Phase 3: State and persistence

- [x] booksReducer handles add (current starts at starting number), updateCurrent, delete
- [x] Reducer never mutates state; unit tests prove it
- [x] storage.ts loads/saves to localStorage under scratchoff-books:v1

## Phase 4: UI

- [x] Dashboard shows Total Tickets Sold and Total Revenue
- [x] Add book form with price dropdown and inline error message
- [x] Book list with inline Current Ticket field, saves on Enter or blur, shows errors
- [x] Delete per book with confirmation (native confirm dialog)
- [x] Empty state tells the user what to do
- [x] Usable on a phone-width screen (table scrolls sideways inside its box)

## Phase 5: Integration tests (Playwright)

- [x] Empty state and zero totals
- [x] Add book; duplicate and invalid input rejected
- [x] Update current ticket via blur and Enter; row and dashboard totals correct across several books
- [x] Invalid current ticket rejected, totals unchanged
- [x] Delete: cancel keeps, confirm removes, totals update
- [x] Data survives reload
- [x] All pass (9 tests); a deliberately broken sales formula fails 4 of them and 3 unit tests

## Out of scope for MVP

Barcode scanning, export/import, settling books.
