import { type Env, json, bad, body, currentUser, limited, sameOrigin } from './_lib';

/** Noodles people added after a scan found nothing. ?barcode= filters. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const code = new URL(request.url).searchParams.get('barcode');
  const q = code
    ? env.DB.prepare('SELECT id, barcode, brand, name, store, price, count, photo, created FROM submissions WHERE barcode = ? AND hidden = 0 ORDER BY created DESC LIMIT 5').bind(code.replace(/\D/g, ''))
    : env.DB.prepare('SELECT id, barcode, brand, name, store, price, count, photo, created FROM submissions WHERE hidden = 0 ORDER BY created DESC LIMIT 200');
  const { results } = await q.all();
  return json(results, 200, { 'cache-control': 'public, max-age=60' });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in to add a noodle.', 401);
  if (await limited(env, `submit:${u.id}`, 20, 86400)) return bad('That is a lot of noodles for one day. Try tomorrow.', 429);
  const b = await body<{ barcode?: string; brand?: string; name?: string; store?: string; price?: number; count?: number; photo?: string }>(request);
  const brand = (b?.brand ?? '').trim().slice(0, 40), name = (b?.name ?? '').trim().slice(0, 100);
  if (!brand || !name) return bad('Enter the brand and flavour.');
  const photo = typeof b?.photo === 'string' && b.photo.startsWith('data:image/jpeg;base64,') && b.photo.length < 160_000 ? b.photo : null;
  const price = Number(b?.price) > 0 && Number(b?.price) < 200 ? Number(b?.price) : null;
  const count = Math.max(1, Math.min(40, Math.round(Number(b?.count) || 1)));
  const barcode = (b?.barcode ?? '').replace(/\D/g, '').slice(0, 14) || null;
  const r = await env.DB.prepare('INSERT INTO submissions (user_id, barcode, brand, name, store, price, count, photo, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(u.id, barcode, brand, name, (b?.store ?? '').slice(0, 40) || null, price, count, photo, Date.now()).run();
  return json({ ok: true, id: r.meta.last_row_id }, 201);
};
