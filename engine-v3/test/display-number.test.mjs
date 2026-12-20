import assert from 'node:assert/strict';
import test from 'node:test';
import {displayNumber,compactNumber} from '../src/client/display-number.mjs';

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


test('compact numbers use k, kk, kkk and kkkk without rounding up', () => {
  for (const [value, expected] of [
    [0, '0'], [999, '999'], [1000, '1k'], [1500, '1,5k'], [12345, '12,3k'], [999999, '999,9k'],
    [1000000, '1kk'], [1234567, '1,2kk'], [149000000n, '149kk'], [2500000000, '2,5kkk'],
    [7000000000000n, '7kkkk'], [123000000000000n, '123kkkk'], [1000000000000000n, '1000kkkk'], [-1500, '-1,5k'], [null, '—'], ['12000', '12k']
  ]) {
    assert.equal(compactNumber(value), expected, String(value));
  }
});
