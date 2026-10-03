import { useEffect, useReducer, useState } from 'react'
import { rememberGame } from './book.ts'
import { booksReducer } from './booksReducer.ts'
import { loadBooks, loadGames, saveBooks, saveGames } from './storage.ts'
import { Dashboard } from './components/Dashboard.tsx'
import { AddBookForm } from './components/AddBookForm.tsx'
import { BookList } from './components/BookList.tsx'

export default function App() {
  const [books, dispatch] = useReducer(booksReducer, undefined, loadBooks)

  const [games, setGames] = useState(loadGames)

  useEffect(() => saveBooks(books), [books])
  useEffect(() => saveGames(games), [games])

  return (
    <>
      <Dashboard books={books} />
      <main>
        <AddBookForm
          books={books}
          games={games}
          onAdd={(book) => {
            dispatch({ type: 'add', book })
            setGames((games) => rememberGame(games, book))
          }}
        />
        <BookList
          books={books}
          onUpdateCurrent={(id, currentTicketNumber) =>
            dispatch({ type: 'updateCurrent', id, currentTicketNumber })
          }
          onReplace={(id, replacement) => dispatch({ type: 'replace', id, replacement })}
          onDelete={(id) => dispatch({ type: 'delete', id })}
          onNewShift={() => dispatch({ type: 'newShift' })}
        />
      </main>
    </>
  )
}
