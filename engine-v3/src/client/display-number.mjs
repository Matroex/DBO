const integerFormat = new Intl.NumberFormat('pl-PL', {
  maximumFractionDigits: 0,
  roundingMode: 'halfExpand',
  signDisplay: 'negative'
});

// 1,23e440 — cyfry ucięte, bez zaokrąglania w górę.
function scientific(n) {
  const s = String(n < 0n ? -n : n), frac = s.slice(1, 3).replace(/0+$/, '');
  return (n < 0n ? '-' : '') + s[0] + (frac ? ',' + frac : '') + 'e' + (s.length - 1);
}

// Skrót do ciasnych miejsc (paski, liczniki): do 999 normalnie, potem k, kk, kkk, kkkk (tysiące, miliony, miliardy, biliony), jedno miejsce po przecinku, bez zaokrąglania w górę.
export function compactNumber(value) {
  if (value == null) return '—';
  let n;
  try { n = typeof value === 'bigint' ? value : BigInt(typeof value === 'string' && /^\d+$/.test(value) ? value : Math.trunc(Number(value))); } catch { return String(value); }
  if (n >= 10n ** 18n || -n >= 10n ** 18n) return scientific(n);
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
  // EXP wysokich poziomów ma setki cyfr.
  if ((typeof value === 'bigint' || typeof value === 'string') && /^\d{22,}$/.test(String(value))) return scientific(BigInt(value));
  if (typeof value === 'number' || typeof value === 'bigint' ||
      typeof value === 'string' && /^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)) {
    return integerFormat.format(value);
  }
  return String(value);
}
