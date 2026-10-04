import type { ScratchOffBook } from './book.ts'

/** A finished shift, saved when Start new shift is clicked. books is how every book stood at that moment. */
export type Shift = { id: string; endedAt: number; books: ScratchOffBook[] }

export const KEEP_SHIFTS = 30

/** The shifts to delete so only the newest `keep` remain. */
export function shiftsToDelete(shifts: Pick<Shift, 'id' | 'endedAt'>[], keep = KEEP_SHIFTS): string[] {
  return shifts
    .toSorted((a, b) => b.endedAt - a.endedAt)
    .slice(keep)
    .map((shift) => shift.id)
}
