import { describe, expect, it } from 'vitest';
import { cheapest, healthScore, per100g, pricePer100g, scoreAll } from '../src/scoring';
import { noodle } from './helpers';

const EVEN = { taste: 1, value: 1, health: 1 };

describe('prices', () => {
  it('uses the single-pack price when that is all we know', () => {
    expect(cheapest(noodle({ price_aud: 2 }))).toEqual({ price: 2, store: null });
  });

  it('works out the per-pack price of a multipack', () => {
    const n = noodle({ price_aud: 2, multipack: { count: 5, price_aud: 6 } });
    expect(cheapest(n)?.price).toBeCloseTo(1.2);
  });

  it('picks the cheapest shop and names it', () => {
    const n = noodle({
      store_prices: [
        { store: 'Coles', price_aud: 2.5, count: 1 },
        { store: 'Woolworths', price_aud: 9, count: 5 },
      ],
    });
    expect(cheapest(n)).toEqual({ price: 1.8, store: 'Woolworths' });
  });

  it('has no price when nothing is known', () => {
    expect(cheapest(noodle())).toBeNull();
  });

  it('converts to price per 100 g using the pack weight', () => {
    expect(pricePer100g(noodle({ price_aud: 1.5, net_weight_g: 120 }))).toBeCloseTo(1.25);
    expect(pricePer100g(noodle({ price_aud: 1.5, net_weight_g: null }))).toBeNull();
  });

  it('converts a per-pack nutrient to per 100 g', () => {
    expect(per100g(noodle({ net_weight_g: 80 }), 1200)).toBe(1500);
    expect(per100g(noodle(), null)).toBeNull();
  });
});

describe('healthScore', () => {
  it('gives no score without sodium, because sodium drives it', () => {
    expect(healthScore(noodle({ nutrition: { energy_kj: 1800, protein_g: 10 } }))).toBeNull();
  });

  it('scores a saltier pack lower', () => {
    const mild = healthScore(noodle({ nutrition: { sodium_mg: 600 } }))!;
    const salty = healthScore(noodle({ nutrition: { sodium_mg: 1800 } }))!;
    expect(mild).toBeGreaterThan(salty);
  });

  it('counts sodium for the whole pack, so a bigger pack of the same recipe scores lower', () => {
    const small = healthScore(noodle({ net_weight_g: 100, nutrition: { sodium_mg: 1000 } }))!;
    const big = healthScore(noodle({ net_weight_g: 200, nutrition: { sodium_mg: 2000 } }))!;
    expect(small).toBeGreaterThan(big);
  });

  it('gives a small bonus for protein', () => {
    const plain = healthScore(noodle({ nutrition: { sodium_mg: 1000 } }))!;
    const protein = healthScore(noodle({ nutrition: { sodium_mg: 1000, protein_g: 15 } }))!;
    expect(protein - plain).toBe(10);
  });

  it('stays between 0 and 100 at the extremes', () => {
    const worst = healthScore(noodle({ nutrition: { sodium_mg: 9000, sat_fat_g: 50, energy_kj: 5000, sugars_g: 60 } }));
    const best = healthScore(noodle({ nutrition: { sodium_mg: 0, protein_g: 40 } }));
    expect(worst).toBe(0);
    expect(best).toBe(100);
  });
});

describe('scoreAll', () => {
  it('maps a star rating out of 5 to 0-100', () => {
    const [s] = scoreAll([noodle({ taste_rating: 4.5 })], EVEN);
    expect(s.scores.taste).toBe(90);
  });

  it('gives the cheapest per 100 g a value of 100 and the dearest 0', () => {
    const list = [
      noodle({ id: 'test-cheap', price_aud: 1 }),
      noodle({ id: 'test-mid', price_aud: 2 }),
      noodle({ id: 'test-dear', price_aud: 4 }),
    ];
    const v = Object.fromEntries(scoreAll(list, EVEN).map((n) => [n.id, n.scores.value]));
    expect(v['test-cheap']).toBe(100);
    expect(v['test-dear']).toBe(0);
    // log scale: $2 sits exactly halfway between $1 and $4
    expect(v['test-mid']).toBe(50);
  });

  it('counts a missing score as a neutral 50 and flags the noodle as incomplete', () => {
    const [s] = scoreAll([noodle({ taste_rating: 5 })], EVEN);
    expect(s.scores.overall).toBe(Math.round((100 + 50 + 50) / 3));
    expect(s.scores.incomplete).toBe(true);
  });

  it('leaves out a score whose weight is 0', () => {
    const [s] = scoreAll([noodle({ taste_rating: 4 })], { taste: 1, value: 0, health: 0 });
    expect(s.scores.overall).toBe(80);
    expect(s.scores.incomplete).toBe(false);
  });

  it('gives no overall score when nothing is known', () => {
    const [s] = scoreAll([noodle()], EVEN);
    expect(s.scores.overall).toBeNull();
  });

  it('lets the weights change the ranking', () => {
    const tasty = noodle({ id: 'test-tasty', taste_rating: 5, price_aud: 4 });
    const cheap = noodle({ id: 'test-cheapo', taste_rating: 2, price_aud: 1 });
    const top = (w: typeof EVEN) => [...scoreAll([tasty, cheap], w)].sort((a, b) => b.scores.overall! - a.scores.overall!)[0].id;
    expect(top({ taste: 3, value: 1, health: 0 })).toBe('test-tasty');
    expect(top({ taste: 1, value: 3, health: 0 })).toBe('test-cheapo');
  });
});
