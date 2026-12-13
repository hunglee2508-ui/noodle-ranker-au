import { describe, expect, it } from 'vitest';
import { alive, bump, mergeStreaks, normalize } from '../src/streak';

describe('bump', () => {
  it('starts a streak on the first visit', () => {
    const { s, firstToday } = bump(null, '2026-12-10');
    expect(firstToday).toBe(true);
    expect(s).toMatchObject({ last: '2026-12-10', count: 1, best: 1 });
  });

  it('adds one for the next day and does nothing on a second visit the same day', () => {
    const day1 = bump(null, '2026-12-10').s;
    const day2 = bump(day1, '2026-12-11');
    expect(day2.s.count).toBe(2);
    const again = bump(day2.s, '2026-12-11');
    expect(again.firstToday).toBe(false);
    expect(again.s.count).toBe(2);
  });

  it('goes back to 1 after a missed day but keeps the best', () => {
    const s = { last: '2026-12-10', count: 5, best: 5, days: ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'] };
    const next = bump(s, '2026-12-12').s;
    expect(next.count).toBe(1);
    expect(next.best).toBe(5);
  });

  it('leaves the streak alone if the clock goes backwards', () => {
    const s = normalize({ last: '2026-12-10', count: 3, best: 3 });
    expect(bump(s, '2026-12-09')).toEqual({ s, firstToday: false });
  });

  it('counts across a month and year end', () => {
    let s = bump(null, '2026-12-31').s;
    s = bump(s, '2027-01-01').s;
    expect(s.count).toBe(2);
  });
});

describe('alive', () => {
  const s = { last: '2026-12-10', count: 4, best: 4, days: [] };
  it('keeps the count if you opened today or yesterday', () => {
    expect(alive(s, '2026-12-10').count).toBe(4);
    expect(alive(s, '2026-12-11').count).toBe(4);
  });
  it('shows 0 once a day was missed', () => {
    expect(alive(s, '2026-12-12').count).toBe(0);
  });
});

describe('normalize', () => {
  it('puts back a count that an old sync cut short, using the saved days', () => {
    const s = normalize({ last: '2026-12-10', count: 1, best: 1, days: ['2026-12-08', '2026-12-09', '2026-12-10'] });
    expect(s.count).toBe(3);
    expect(s.best).toBe(3);
  });

  it('drops bad dates and duplicates', () => {
    const s = normalize({ last: '2026-12-10', count: 1, days: ['2026-12-10', '2026-12-10', 'yesterday', '12/09/2026'] as string[] });
    expect(s.days).toEqual(['2026-12-10']);
  });

  it('turns junk into an empty streak', () => {
    expect(normalize(null)).toEqual({ last: null, count: 0, best: 0, days: [] });
    expect(normalize({ last: 'not a date', count: 9 } as never).count).toBe(0);
  });
});

describe('mergeStreaks', () => {
  it('returns nothing when neither copy has a streak', () => {
    expect(mergeStreaks(null, undefined)).toBeNull();
  });

  it('keeps the only copy that has a streak', () => {
    const s = { last: '2026-12-10', count: 2, best: 2, days: ['2026-12-09', '2026-12-10'] };
    expect(mergeStreaks(s, null)).toEqual(normalize(s));
    expect(mergeStreaks(null, s)).toEqual(normalize(s));
  });

  it('joins a long streak with a phone that was offline for a while (the bug that cut streaks to 1)', () => {
    // Account: 10 days ending 9 Dec. Offline phone: opened today only, 10 Dec.
    const account = { last: '2026-12-09', count: 10, best: 10, days: [] };
    const phone = { last: '2026-12-10', count: 1, best: 1, days: [] };
    const merged = mergeStreaks(account, phone)!;
    expect(merged.last).toBe('2026-12-10');
    expect(merged.count).toBe(11);
    expect(mergeStreaks(phone, account)).toEqual(merged); // order doesn't matter
  });

  it('joins overlapping runs from earlier start to later end', () => {
    const a = { last: '2026-12-08', count: 5, best: 5, days: [] }; // 4-8 Dec
    const b = { last: '2026-12-10', count: 4, best: 4, days: [] }; // 7-10 Dec
    expect(mergeStreaks(a, b)!.count).toBe(7); // 4-10 Dec
  });

  it('lets the later run win when there is a gap between them', () => {
    const old = { last: '2026-12-05', count: 20, best: 20, days: [] };
    const recent = { last: '2026-12-10', count: 2, best: 2, days: [] };
    const merged = mergeStreaks(old, recent)!;
    expect(merged.count).toBe(2);
    expect(merged.best).toBe(20);
  });
});
