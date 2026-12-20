const integerFormat = new Intl.NumberFormat('pl-PL', {
  maximumFractionDigits: 0,
  roundingMode: 'halfExpand',
  signDisplay: 'negative'
});

// Skrót do ciasnych miejsc (paski, liczniki): do 999 normalnie, potem k, kk, kkk, kkkk (tysiące, miliony, miliardy, biliony), jedno miejsce po przecinku, bez zaokrąglania w górę.
export function compactNumber(value) {
  if (value == null) return '—';
  let n;
  try { n = typeof value === 'bigint' ? value : BigInt(Math.trunc(Number(value))); } catch { return String(value); }
  if (!Number.isFinite(Number(n))) return String(value);
  const sign = n < 0n ? '-' : '';
  if (n < 0n) n = -n;
  if (n < 1000n) return sign + n.toString();
  let steps = 0, unit = 1000n;
  while (steps < 3 && n >= unit * 1000n) { unit *= 1000n; steps++; }
  const tenths = n * 10n / unit, whole = tenths / 10n, frac = tenths % 10n;
  return sign + whole + (frac ? ',' + frac : '') + 'k'.repeat(steps + 1);
}

export function displayNumber(value) {
  if (value == null) return '—';
  if (typeof value === 'number' || typeof value === 'bigint' ||
      typeof value === 'string' && /^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)) {
    return integerFormat.format(value);
  }
  return String(value);
}
