import { type Env, json, bad, body, currentUser, limited, ip, sameOrigin } from '../_lib';

interface Sub { endpoint?: string; keys?: { p256dh?: string; auth?: string }; watch?: { k: string; t: string }[]; nightly?: boolean; prefs?: Record<string, boolean>; targets?: { k: string; t: string; max: number }[] }
const okEndpoint = (e: string) => /^https:\/\/[\w.-]+\//.test(e) && e.length < 800;

/** Save (or refresh) this phone's push subscription and the noodles it watches. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  if (await limited(env, `pushsub:${ip(request)}`, 60, 3600)) return bad('Slow down.', 429);
  const b = await body<Sub>(request);
  const endpoint = b?.endpoint ?? '';
  if (!okEndpoint(endpoint)) return bad('Bad subscription.');
  const watch = (b?.watch ?? []).filter((w) => /^[rp]-[\w-]+$/.test(w?.k ?? '')).slice(0, 200).map((w) => ({ k: w.k, t: String(w.t ?? '').slice(0, 80) }));
  const prefs = Object.fromEntries(['friends', 'deals', 'rises', 'quiet', 'digest'].filter((k) => typeof b?.prefs?.[k] === 'boolean').map((k) => [k, b!.prefs![k]]));
  const targets = (b?.targets ?? []).filter((x) => /^[rp]-[\w-]+$/.test(x?.k ?? '') && Number(x.max) > 0).slice(0, 100)
    .map((x) => ({ k: x.k, t: String(x.t ?? '').slice(0, 80), max: Math.round(Number(x.max) * 100) / 100 }));
  const u = await currentUser(request, env);
  await env.DB.prepare(`INSERT INTO push_subs (endpoint, user_id, p256dh, auth, watch, nightly, prefs, targets, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET user_id = COALESCE(excluded.user_id, push_subs.user_id), watch = excluded.watch, nightly = excluded.nightly,
      prefs = excluded.prefs, targets = excluded.targets`)
    .bind(endpoint, u?.id ?? null, b?.keys?.p256dh ?? null, b?.keys?.auth ?? null, JSON.stringify(watch), b?.nightly ? 1 : 0, JSON.stringify(prefs), JSON.stringify(targets), Date.now()).run();
  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<{ endpoint?: string }>(request);
  if (b?.endpoint) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(b.endpoint).run();
  return json({ ok: true });
};
