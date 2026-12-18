import { describe, expect, it } from 'vitest';
import { observedLengthClass } from './length-evidence';

describe('observed ciphertext lengths', () => {
  it('keeps one observation distinct from a measured tie', () => {
    expect(observedLengthClass([41])).toBe('single');
    expect(observedLengthClass([41, 41])).toBe('equal');
  });

  it('reports different lengths even when the first two observations tie', () => {
    expect(observedLengthClass([41, 41, 68])).toBe('different');
  });
});
