import { useEffect, useReducer } from 'react'
import { booksReducer } from './booksReducer.ts'
import { loadBooks, saveBooks } from './storage.ts'
import { Dashboard } from './components/Dashboard.tsx'
import { AddBookForm } from './components/AddBookForm.tsx'
import { BookList } from './components/BookList.tsx'

export default function App() {
  const [books, dispatch] = useReducer(booksReducer, undefined, loadBooks)

  useEffect(() => saveBooks(books), [books])

  return (
    <>
      <Dashboard books={books} />
      <main>
        <AddBookForm books={books} onAdd={(book) => dispatch({ type: 'add', book })} />
        <BookList
          books={books}
          onUpdateCurrent={(id, currentTicketNumber) =>
            dispatch({ type: 'updateCurrent', id, currentTicketNumber })
          }
          onDelete={(id) => dispatch({ type: 'delete', id })}
          onNewShift={() => dispatch({ type: 'newShift' })}
        />
      </main>
    </>
  )
}
