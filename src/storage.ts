import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore'
import { forgetScannedNames, type GameInfo, type Games, type ScratchOffBook } from './book.ts'
import { booksReducer, diffBooks } from './booksReducer.ts'
import { db } from './firebase.ts'
import { KEEP_SHIFTS, shiftsToDelete, type Shift } from './shifts.ts'

export type Store = { id: string; name: string }

const booksOf = (storeId: string) => collection(db, 'stores', storeId, 'books')
const gamesOf = (storeId: string) => collection(db, 'stores', storeId, 'games')
const shiftsOf = (storeId: string) => collection(db, 'stores', storeId, 'shifts')

/** The stores this login can open: its own store, or every store for the owner. */
export function watchStores(uid: string, onChange: (stores: Store[]) => void): Unsubscribe {
  const mine = query(collection(db, 'stores'), where('members', 'array-contains', uid))
  return onSnapshot(mine, (snap) =>
    onChange(
      snap.docs.map((d) => ({ id: d.id, name: String(d.data().name) })).toSorted((a, b) => a.name.localeCompare(b.name)),
    ),
  )
}

export function watchBooks(storeId: string, onChange: (books: ScratchOffBook[]) => void): Unsubscribe {
  return onSnapshot(booksOf(storeId), (snap) =>
    onChange(snap.docs.map((d) => d.data() as ScratchOffBook).toSorted((a, b) => a.id - b.id)),
  )
}

export function watchGames(storeId: string, onChange: (games: Games) => void): Unsubscribe {
  return onSnapshot(gamesOf(storeId), (snap) =>
    onChange(forgetScannedNames(Object.fromEntries(snap.docs.map((d) => [d.id, d.data() as GameInfo])))),
  )
}

/** Saves the books an action changed. Firestore shows the change at once, even offline, and syncs later. */
export function applyBooks(storeId: string, before: ScratchOffBook[], after: ScratchOffBook[]): void {
  const batch = writeBatch(db)
  if (!addBookChanges(batch, storeId, before, after)) return
  batch.commit().catch((error) => console.error('Saving books failed', error))
}

/** Adds the books that changed to the batch. Returns false when nothing changed. */
function addBookChanges(batch: WriteBatch, storeId: string, before: ScratchOffBook[], after: ScratchOffBook[]): boolean {
  const { write, remove } = diffBooks(before, after)
  for (const book of write) batch.set(doc(booksOf(storeId), String(book.id)), book)
  for (const slot of remove) batch.delete(doc(booksOf(storeId), String(slot)))
  return write.length > 0 || remove.length > 0
}

/** The store's saved shifts, newest first. */
export function watchShifts(storeId: string, onChange: (shifts: Shift[]) => void): Unsubscribe {
  const newest = query(shiftsOf(storeId), orderBy('endedAt', 'desc'), limit(KEEP_SHIFTS))
  return onSnapshot(newest, (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Shift, 'id'>) }))))
}

/**
 * Saves the finished shift and starts the next one in a single batch, so one never happens without the other.
 * Then deletes shifts beyond the newest 30.
 */
export function startNewShift(storeId: string, books: ScratchOffBook[]): void {
  const batch = writeBatch(db)
  batch.set(doc(shiftsOf(storeId)), { endedAt: Date.now(), books })
  addBookChanges(batch, storeId, books, booksReducer(books, { type: 'newShift' }))
  // Clean up once the new shift has reached the database (after reconnecting, if offline), so it is counted
  batch
    .commit()
    .then(() => deleteOldShifts(storeId))
    .catch((error) => console.error('Starting a new shift failed', error))
}

async function deleteOldShifts(storeId: string): Promise<void> {
  // Usually one more than the limit, since this runs after every new shift
  const snap = await getDocs(shiftsOf(storeId))
  const old = shiftsToDelete(snap.docs.map((d) => ({ id: d.id, endedAt: d.data().endedAt as number })))
  if (old.length === 0) return
  const batch = writeBatch(db)
  for (const id of old) batch.delete(doc(shiftsOf(storeId), id))
  await batch.commit()
}

/**
 * Adds a book to its slot. The returned promise rejects if another device filled that slot first:
 * the security rules only let an add replace a book it created itself (see addId in firestore.rules).
 */
export function addBook(storeId: string, book: ScratchOffBook): Promise<void> {
  return setDoc(doc(booksOf(storeId), String(book.id)), { ...book, addId: crypto.randomUUID() })
}

export function saveGame(storeId: string, gameNumber: string, game: GameInfo): void {
  setDoc(doc(gamesOf(storeId), gameNumber), game).catch((error) => console.error('Saving game failed', error))
}

/**
 * Uploads books and games kept in this browser before Firebase. Each book counts as a new add.
 * The batch is queued locally right away, so it is safe to clear the old copy afterwards, even offline.
 */
export function importBooks(storeId: string, books: ScratchOffBook[], games: Games): void {
  const batch = writeBatch(db)
  for (const book of books) {
    batch.set(doc(booksOf(storeId), String(book.id)), { ...book, addId: crypto.randomUUID() })
  }
  for (const [gameNumber, game] of Object.entries(games)) batch.set(doc(gamesOf(storeId), gameNumber), game)
  batch.commit().catch((error) => console.error('Uploading books failed', error))
}
