import { describe, expect, it } from 'vitest';
import { fuzzyMatch, haystack, suggest } from '../src/search';

const shin = haystack('Nongshim', 'Shin Ramyun', 'spicy beef');
const buldak = haystack('Samyang', 'Buldak Hot Chicken Ramen');
const migoreng = haystack('Indomie', 'Mi Goreng Fried Noodles');

describe('fuzzyMatch', () => {
  it('matches plain words, any case', () => {
    expect(fuzzyMatch(shin, 'SHIN')).toBe(true);
    expect(fuzzyMatch(shin, 'ramyun')).toBe(true);
  });

  it('needs every word in the query', () => {
    expect(fuzzyMatch(shin, 'shin beef')).toBe(true);
    expect(fuzzyMatch(shin, 'shin chicken')).toBe(false);
  });

  it('forgives small typos in longer words', () => {
    expect(fuzzyMatch(migoreng, 'indomi')).toBe(true);
    expect(fuzzyMatch(buldak, 'buldack')).toBe(true);
    expect(fuzzyMatch(shin, 'nongshin')).toBe(true);
  });

  it('allows one typo in a 4-letter word but none in shorter words', () => {
    expect(fuzzyMatch(shin, 'shan')).toBe(true); // one letter off "shin"
    expect(fuzzyMatch(shin, 'ran')).toBe(false); // too short to guess "ram..."
  });

  it('finds a brand by its nickname or another language', () => {
    expect(fuzzyMatch(shin, '농심')).toBe(true);
    expect(fuzzyMatch(shin, '辛拉面')).toBe(true);
    expect(fuzzyMatch(buldak, 'fire noodle')).toBe(true);
    expect(fuzzyMatch(haystack('Master Kong', 'Braised Beef'), 'kangshifu')).toBe(true);
  });

  it('translates flavour words from Chinese, Korean and Vietnamese', () => {
    expect(fuzzyMatch(shin, '牛肉')).toBe(true);
    expect(fuzzyMatch(buldak, '치즈')).toBe(false);
    expect(fuzzyMatch(buldak, 'gà')).toBe(true);
    expect(fuzzyMatch(shin, 'thịt bò')).toBe(true);
    expect(fuzzyMatch(buldak, 'thịt bò')).toBe(false);
  });

  it('ignores accents and punctuation', () => {
    expect(fuzzyMatch(haystack('Uni-President', 'Beef Noodles'), 'uni president')).toBe(true);
  });

  it('matches everything on an empty query', () => {
    expect(fuzzyMatch(shin, '   ')).toBe(true);
  });
});

describe('suggest', () => {
  const vocab = ['Nongshim', 'Samyang', 'Indomie', 'Ottogi'];

  it('offers the closest known word', () => {
    expect(suggest('samyng', vocab)).toBe('Samyang');
    expect(suggest('otoggi', vocab)).toBe('Ottogi');
  });

  it('stays quiet for exact matches, very short queries and nonsense', () => {
    expect(suggest('indomie', vocab)).toBeNull();
    expect(suggest('ab', vocab)).toBeNull();
    expect(suggest('zzzzzzzz', vocab)).toBeNull();
  });
});
