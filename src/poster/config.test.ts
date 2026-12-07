import { describe, expect, it } from 'vitest';
import { SIZES, customSizeIssue, printSize } from './config';
import { computeLayout } from './layout';

describe('custom print size', () => {
  it('accepts portrait sheets inside the limits', () => {
    expect(customSizeIssue(250, 350)).toBeNull();
    expect(customSizeIssue(100, 125)).toBeNull(); // smallest, squarest
    expect(customSizeIssue(1000, 1500)).toBeNull(); // largest, tallest
  });

  it('names what is wrong', () => {
    expect(customSizeIssue(90, 125)).toBe('tooSmall');
    expect(customSizeIssue(1010, 1400)).toBe('tooLarge');
    expect(customSizeIssue(300, 300)).toBe('tooSquare');
    expect(customSizeIssue(400, 300)).toBe('tooSquare'); // landscape
    expect(customSizeIssue(200, 310)).toBe('tooTall');
    expect(customSizeIssue(NaN, 300)).toBe('tooSmall');
  });

  it('uses the custom size only when selected and valid', () => {
    expect(printSize({ sizeId: 'custom', customSize: { w: 250, h: 350 } })).toMatchObject({ id: 'custom', w: 250, h: 350, label: '25 × 35 cm' });
    expect(printSize({ sizeId: 'a4', customSize: { w: 250, h: 350 } }).id).toBe('a4');
    expect(printSize({ sizeId: 'custom', customSize: { w: 300, h: 300 } }).id).toBe('30x40');
  });

  it('keeps the words on the sheet at the squarest allowed ratio', () => {
    for (const legend of [true, false]) {
      const L = computeLayout('compass', legend, 1.25);
      expect(L.detailsY + 60).toBeLessThan(L.H - L.inset);
    }
  });

  it('every preset is inside the custom limits too', () => {
    for (const s of SIZES) expect(customSizeIssue(Math.round(s.w), Math.round(s.h))).toBeNull();
  });
});
