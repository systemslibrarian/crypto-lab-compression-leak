export function observedLengthClass(lengths: readonly number[]): 'single' | 'equal' | 'different' {
  if (lengths.length === 1) return 'single';
  return new Set(lengths).size > 1 ? 'different' : 'equal';
}
