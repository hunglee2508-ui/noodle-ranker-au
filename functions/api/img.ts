import type { Env } from './_lib';
import photos from '../../src/data/photos.json';

// Pack photos come from shop websites, which don't allow other sites to read the image bytes.
// The share card draws the photo onto a canvas, so it fetches it through here (same origin).
// Only photo addresses the app itself uses are allowed, so this is not an open proxy.
const allowed = new Set(Object.values(photos as Record<string, string>));
const okHost = /(^|\.)(umall\.com\.au|kmall09\.com\.au|asianpantry\.com\.au|coles\.com\.au|woolworths\.com\.au|aldi\.com\.au|cdn\.shopify\.com|openfoodfacts\.org|fairprice\.com\.sg|maggi\.com\.au)$/;

export const onRequestGet: PagesFunction<Env> = async ({ request }) => {
  const u = new URL(request.url).searchParams.get('u') ?? '';
  let target: URL;
  try { target = new URL(u); } catch { return new Response('Bad url', { status: 400 }); }
  if (target.protocol !== 'https:' || !(allowed.has(u) || okHost.test(target.hostname))) return new Response('Not allowed', { status: 403 });
  const r = await fetch(target.toString(), { cf: { cacheTtl: 86400, cacheEverything: true } } as RequestInit);
  const type = r.headers.get('content-type') ?? '';
  if (!r.ok || !type.startsWith('image/')) return new Response('Not an image', { status: 502 });
  const len = Number(r.headers.get('content-length') ?? 0);
  if (len > 5_000_000) return new Response('Too big', { status: 413 });
  return new Response(r.body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400' } });
};
