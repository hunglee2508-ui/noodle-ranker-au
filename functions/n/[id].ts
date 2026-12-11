import type { Env } from '../api/_lib';
import { withPreview } from '../_og';
import noodles from '../../src/data/noodles.json';
import photos from '../../src/data/photos.json';

interface N { id: string; brand: string; name: string; taste_rating: number | null; price_aud: number | null; multipack: { count: number; price_aud: number } | null; stores: string[]; spice: number }

/** /n/<noodle-id>: opens that noodle in the app, with a preview card for shared links. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const id = String(params.id);
  const n = (noodles as N[]).find((x) => x.id === id);
  const origin = new URL(request.url).origin;
  if (!n) return Response.redirect(`${origin}/`, 302);
  const per = n.multipack ? n.multipack.price_aud / n.multipack.count : n.price_aud;
  const brand = n.brand.replace(/\s*\(.*\)/, '');
  const name = n.name.replace(/\s*\([^)]*[一-鿿][^)]*\)/, '');
  const bits = [
    n.taste_rating != null ? `Taste ${n.taste_rating}/5` : '',
    per != null ? `from $${per.toFixed(2)} a pack` : '',
    n.spice ? '🌶'.repeat(Math.min(3, n.spice)) : '',
    `prices, nutrition and where to buy it in Australia`,
  ].filter(Boolean);
  return withPreview(env, request, {
    title: `${brand} ${name} – Noodle Ranker AU`,
    description: bits.join(' · '),
    image: (photos as Record<string, string>)[id] ?? `${origin}/og-soy.png`,
    url: `${origin}/n/${id}`,
  });
};
