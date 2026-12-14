import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePercentage,
  formatINR,
  parseRupeesToPaise,
  sumPaise,
} from '../money';

test('parseRupeesToPaise parses decimal rupee inputs without float drift', () => {
  assert.equal(parseRupeesToPaise('19.99'), 1999);
  assert.equal(parseRupeesToPaise('₹2,500.50'), 250050);
  assert.equal(parseRupeesToPaise('1000'), 100000);
  assert.equal(parseRupeesToPaise('0.05'), 5);
  assert.equal(parseRupeesToPaise('-125.5'), -12550);
});

test('parseRupeesToPaise rejects invalid amounts', () => {
  assert.throws(() => parseRupeesToPaise(''));
  assert.throws(() => parseRupeesToPaise('12.345'));
  assert.throws(() => parseRupeesToPaise('abc'));
});

test('formatINR formats Indian lakh/crore grouping accurately', () => {
  assert.equal(formatINR(0), '₹0.00');
  assert.equal(formatINR(250000), '₹2,500.00');
  assert.equal(formatINR(12500050), '₹1,25,000.50');
  assert.equal(formatINR(-45075), '-₹450.75');
  assert.equal(formatINR(45000, { showDecimals: false, showPlus: true }), '+₹450');
});

test('calculatePercentage and sumPaise operate strictly on integers', () => {
  assert.equal(calculatePercentage(2500000, 4000000), 62.5);
  assert.equal(calculatePercentage(0, 4000000), 0);
  assert.equal(sumPaise([1999, 250050, -500]), 251549);
});
