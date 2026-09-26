import type { ScratchOffBook } from './book.ts'

const KEY = 'scratchoff-books:v1'

export function loadBooks(): ScratchOffBook[] {
  return JSON.parse(localStorage.getItem(KEY) ?? '[]')
}

export function saveBooks(books: ScratchOffBook[]): void {
  localStorage.setItem(KEY, JSON.stringify(books))
}
