import assert from 'node:assert/strict';
import module from 'node:module';
import test from 'node:test';
import { getInitials } from '../src/lib/utils';

module.registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: '' };
    }
    return nextLoad(url, context);
  }
});

const { buttonVariants } = await import('../src/components/ui/buttonVariants');
const { badgeVariants } = await import('../src/components/ui/badge-variants');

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

test('buttonVariants returns default and custom classes', () => {
  assert.equal(buttonVariants(), 'btn');
  assert.equal(
    buttonVariants({ variant: 'destructive', size: 'sm', className: 'extra-class' }),
    'btn btn--destructive btn--sm extra-class'
  );
});

test('badgeVariants returns default and custom classes', () => {
  assert.equal(badgeVariants(), 'badge');
  assert.equal(
    badgeVariants({ variant: 'secondary', size: 'lg', className: 'custom-badge' }),
    'badge badge--secondary badge--lg custom-badge'
  );
});
