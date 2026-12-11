import { priceBoard, type LoggedPrice, type PriceRow } from './prices';
import type { ScoredNoodle } from './types';

/** One ranked noodle on special this week, with the store row the deal comes from. */
export interface Deal { n: ScoredNoodle; row: PriceRow }

/**
 * The single source for "is this noodle on a deal?". Every screen (Home rail and its count,
 * the Noodles Deals chip, card badges, the weekly pop-up, alerts) reads from this, so the
 * numbers always match. Flyer specials are already merged into store_prices as on_special.
 */
export function dealRow(n: ScoredNoodle, logged: LoggedPrice[] = []): PriceRow | null {
  return priceBoard(n, logged).rows.filter((r) => r.deal && r.inStock).sort((a, b) => a.perPack - b.perPack)[0] ?? null;
}

/** Every ranked noodle on a deal, best score first. */
export function weekDeals(scored: ScoredNoodle[], logged: LoggedPrice[] = []): Deal[] {
  const out: Deal[] = [];
  for (const n of scored) {
    const row = dealRow(n, logged);
    if (row) out.push({ n, row });
  }
  return out.sort((a, b) => (b.n.scores.overall ?? 0) - (a.n.scores.overall ?? 0));
}
