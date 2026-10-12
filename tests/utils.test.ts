import assert from 'node:assert/strict';
import test from 'node:test';
import { getInitials } from '../src/lib/utils';

test('getInitials returns ?? for an empty name', () => {
  assert.equal(getInitials(''), '??');
});

test('getInitials returns ?? for a name with spaces only', () => {
  assert.equal(getInitials('   '), '??');
});

test('getInitials returns the first letter uppercased for a single name', () => {
  assert.equal(getInitials('alice'), 'A');
});

test('getInitials returns first and last initials for two names', () => {
  assert.equal(getInitials('alice baker'), 'AB');
});

test('getInitials ignores extra whitespace and uses first and last parts', () => {
  assert.equal(getInitials(' alice  middle baker '), 'AB');
});
