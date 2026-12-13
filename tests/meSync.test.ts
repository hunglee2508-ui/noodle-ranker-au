import { describe, expect, it } from 'vitest';
import { EMPTY, merge, stampChanges, type MeData } from '../src/meSync';

const data = (over: Partial<MeData> = {}): MeData => ({ ...EMPTY, ...over });

describe('stampChanges', () => {
  it('marks an add with +time and a remove with -time', () => {
    const before = data({ favs: ['a'] });
    const after = stampChanges(before, data({ favs: ['b'] }), 1000);
    expect(after.marks).toEqual({ 'fav:b': 1000, 'fav:a': -1000 });
  });

  it('returns the same object when nothing changed', () => {
    const d = data({ favs: ['a'] });
    expect(stampChanges(d, d, 1000)).toBe(d);
  });

  it('always moves an item\'s time forward, even if the clock is behind', () => {
    const added = stampChanges(data(), data({ favs: ['a'] }), 5000);
    const removed = stampChanges(added, { ...added, favs: [] }, 1000);
    expect(removed.marks!['fav:a']).toBe(-5001);
  });

  it('marks a pantry count that changed', () => {
    const after = stampChanges(data({ pantry: { a: 1 } }), data({ pantry: { a: 3 } }), 2000);
    expect(after.marks).toEqual({ 'pantry:a': 2000 });
  });
});

describe('merge', () => {
  it('joins the saved lists of both copies without duplicates', () => {
    const m = merge(data({ favs: ['a', 'b'] }), data({ favs: ['b', 'c'] }));
    expect(m.favs.sort()).toEqual(['a', 'b', 'c']);
  });

  it('does not bring back a noodle deleted on another phone (tombstone)', () => {
    // Phone A saved "a", then deleted it at t=2000. Phone B still has the old copy from t=1000.
    const phoneA = data({ favs: [], marks: { 'fav:a': -2000 } });
    const phoneB = data({ favs: ['a'], marks: { 'fav:a': 1000 } });
    expect(merge(phoneA, phoneB).favs).toEqual([]);
    expect(merge(phoneB, phoneA).favs).toEqual([]);
  });

  it('keeps a noodle that was saved again after it was deleted', () => {
    const phoneA = data({ favs: [], marks: { 'fav:a': -2000 } });
    const phoneB = data({ favs: ['a'], marks: { 'fav:a': 3000 } });
    expect(merge(phoneA, phoneB).favs).toEqual(['a']);
  });

  it('lets a delete win a tie with an add', () => {
    const phoneA = data({ favs: [], marks: { 'fav:a': -2000 } });
    const phoneB = data({ favs: ['a'], marks: { 'fav:a': 2000 } });
    expect(merge(phoneB, phoneA).favs).toEqual([]);
  });

  it('takes each pantry count from the copy that changed it last', () => {
    const a = data({ pantry: { x: 1, y: 5 }, marks: { 'pantry:x': 3000, 'pantry:y': 1000 } });
    const b = data({ pantry: { x: 4, y: 2 }, marks: { 'pantry:x': 2000, 'pantry:y': 4000 } });
    expect(merge(a, b).pantry).toEqual({ x: 1, y: 2 });
  });

  it('sorts check-ins newest first', () => {
    const c = (key: string, date: string) => ({ key, rating: 4, note: '', photo: null, date });
    const m = merge(data({ tried: [c('a', '2026-12-01')] }), data({ tried: [c('b', '2026-12-09')] }));
    expect(m.tried.map((t) => t.key)).toEqual(['b', 'a']);
  });

  it('merges the streak too', () => {
    const m = merge(
      data({ streak: { last: '2026-12-09', count: 10, best: 10, days: [] } }),
      data({ streak: { last: '2026-12-10', count: 1, best: 1, days: [] } }),
    );
    expect(m.streak?.count).toBe(11);
  });
});
