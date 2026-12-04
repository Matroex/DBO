import assert from 'node:assert/strict';
import test from 'node:test';
import {displayNumber} from '../src/client/display-number.mjs';

test('displayed numbers round to the nearest integer, including signed halves', () => {
  for (const [value, expected] of [
    [1.49, '1'], [1.5, '2'], [-1.5, '-2'], [-0.49, '0'],
    ['4.50', '5'], [null, '—'], ['Niedostępne', 'Niedostępne']
  ]) {
    assert.equal(displayNumber(value), expected);
  }
});

test('large decimal strings and bigint balances retain integer precision', () => {
  const expected = '9\u00a0007\u00a0199\u00a0254\u00a0740\u00a0993';
  assert.equal(displayNumber('9007199254740992.5'), expected);
  assert.equal(displayNumber(9007199254740993n), expected);
});

