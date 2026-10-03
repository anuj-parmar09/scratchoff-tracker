import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import type { Games, ScratchOffBook } from './book.ts'
import { booksReducer, type BooksAction } from './booksReducer.ts'
import { auth } from './firebase.ts'
import { clearLegacyData, loadBooks, loadGames } from './legacy.ts'
import { addBook, applyBooks, importBooks, saveGame, watchBooks, watchGames, watchStores, type Store } from './storage.ts'
import { SignIn } from './components/SignIn.tsx'
import { StorePicker } from './components/StorePicker.tsx'
import { Dashboard } from './components/Dashboard.tsx'
import { AddBookForm } from './components/AddBookForm.tsx'
import { BookList } from './components/BookList.tsx'

export default function App() {
  // undefined while Firebase checks for a saved sign-in
  const [user, setUser] = useState<User | null | undefined>(undefined)
  useEffect(() => onAuthStateChanged(auth, setUser), [])

  if (user === undefined) return <p className="loading">Loading…</p>
  if (!user) return <SignIn />
  return <Stores key={user.uid} user={user} />
}

function Stores({ user }: { user: User }) {
  const [stores, setStores] = useState<Store[] | null>(null)
  const [picked, setPicked] = useState<Store | null>(null)
  useEffect(() => watchStores(user.uid, setStores), [user.uid])

  if (!stores) return <p className="loading">Loading…</p>
  const store = stores.length === 1 ? stores[0] : stores.find((s) => s.id === picked?.id)
  if (!store) return <StorePicker stores={stores} onPick={setPicked} onSignOut={() => signOut(auth)} />
  return (
    <StoreBooks
      key={store.id}
      store={store}
      onSwitchStore={stores.length > 1 ? () => setPicked(null) : undefined}
    />
  )
}

function StoreBooks({ store, onSwitchStore }: { store: Store; onSwitchStore?: () => void }) {
  const [books, setBooks] = useState<ScratchOffBook[] | null>(null)
  const [games, setGames] = useState<Games | null>(null)
  const [legacyBooks, setLegacyBooks] = useState(loadBooks)
  useEffect(() => watchBooks(store.id, setBooks), [store.id])
  useEffect(() => watchGames(store.id, setGames), [store.id])

  if (!books || !games) return <p className="loading">Loading…</p>

  const dispatch = (action: BooksAction) => applyBooks(store.id, books, booksReducer(books, action))

  function uploadLegacy() {
    importBooks(store.id, legacyBooks, loadGames())
    clearLegacyData()
    setLegacyBooks([])
  }

  return (
    <>
      <Dashboard books={books} storeName={store.name} onSwitchStore={onSwitchStore} onSignOut={() => signOut(auth)} />
      <main>
        {books.length === 0 && legacyBooks.length > 0 && (
          <p className="notice">
            This device has {legacyBooks.length} {legacyBooks.length === 1 ? 'book' : 'books'} saved from before.{' '}
            <button type="button" onClick={uploadLegacy}>
              Upload them to {store.name}
            </button>
          </p>
        )}
        <AddBookForm
          books={books}
          games={games}
          onAdd={(book) => {
            const { gameName, ticketPrice, bookSize } = book
            saveGame(store.id, book.gameNumber, { gameName, ticketPrice, bookSize })
            const [added] = booksReducer([], { type: 'add', book })
            return addBook(store.id, added)
          }}
        />
        <BookList
          books={books}
          onUpdateCurrent={(id, currentTicketNumber) => dispatch({ type: 'updateCurrent', id, currentTicketNumber })}
          onReplace={(id, replacement) => dispatch({ type: 'replace', id, replacement })}
          onDelete={(id) => dispatch({ type: 'delete', id })}
          onNewShift={() => dispatch({ type: 'newShift' })}
        />
      </main>
    </>
  )
}
