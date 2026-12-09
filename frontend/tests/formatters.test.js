
import test from 'node:test'
import assert from 'node:assert/strict'
import { formatDuration, formatDate } from '../src/lib/formatters.js'

test('formats seconds into minutes and seconds', () => {
  assert.equal(formatDuration(125), '2:05')
  assert.equal(formatDuration(60), '1:00')
  assert.equal(formatDuration(9), '0:09')
})

test('handles zero and missing duration', () => {
  assert.equal(formatDuration(0), '0:00')
  assert.equal(formatDuration(), '0:00')
})

test('handles negative and invalid duration values', () => {
  assert.equal(formatDuration(-10), '0:00')
  assert.equal(formatDuration('invalid'), '0:00')
})

test('formats a valid date', () => {
  const result = formatDate('2026-12-09T10:00:00.000Z')
  assert.notEqual(result, 'Date unavailable')
  assert.ok(result.length > 0)
})

test('handles missing and invalid dates', () => {
  assert.equal(formatDate(null), 'Date unavailable')
  assert.equal(formatDate(''), 'Date unavailable')
  assert.equal(formatDate('invalid-date'), 'Date unavailable')
})
