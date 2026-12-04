const integerFormat = new Intl.NumberFormat('pl-PL', {
  maximumFractionDigits: 0,
  roundingMode: 'halfExpand',
  signDisplay: 'negative'
});

export function displayNumber(value) {
  if (value == null) return '—';
  if (typeof value === 'number' || typeof value === 'bigint' ||
      typeof value === 'string' && /^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)) {
    return integerFormat.format(value);
  }
  return String(value);
}
