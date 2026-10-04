import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shiftsToDelete } from './shifts.ts'

const shifts = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `s${i + 1}`, endedAt: (i + 1) * 1000 }))

test('shiftsToDelete keeps everything up to 30 shifts', () => {
  assert.deepEqual(shiftsToDelete([]), [])
  assert.deepEqual(shiftsToDelete(shifts(29)), [])
  assert.deepEqual(shiftsToDelete(shifts(30)), [])
})

test('shiftsToDelete removes the oldest beyond 30', () => {
  assert.deepEqual(shiftsToDelete(shifts(31)), ['s1'])
  assert.deepEqual(shiftsToDelete(shifts(33)), ['s3', 's2', 's1'])
})

test('shiftsToDelete goes by when shifts were saved, not their order', () => {
  const mixed = shifts(31).toReversed().toSorted((a, b) => a.id.localeCompare(b.id))
  assert.deepEqual(shiftsToDelete(mixed), ['s1'])
  assert.deepEqual(shiftsToDelete(shifts(5), 2), ['s3', 's2', 's1'])
})
