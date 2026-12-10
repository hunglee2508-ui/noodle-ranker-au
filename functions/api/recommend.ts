import { type Env, json, bad, body, currentUser, sameOrigin, limited } from './_lib';
import { notify } from './_notify';

/** Send a noodle to a friend: { to, key, title, note }. Only to people you follow or who follow you. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in to send noodles to friends.', 401);
  if (await limited(env, `rec:${u.id}`, 40, 86400)) return bad('That is a lot of noodles for one day. Try tomorrow.', 429);
  const b = await body<{ to?: string[] | string; key?: string; title?: string; note?: string }>(request);
  const key = (b?.key ?? '').slice(0, 120);
  if (!/^[rp]-[\w-]+$/.test(key)) return bad('Bad request.');
  const to = [...new Set((Array.isArray(b?.to) ? b!.to : [b?.to ?? '']).map((x) => String(x).slice(0, 40)).filter(Boolean))].slice(0, 10);
  if (!to.length) return bad('Pick a friend.');
  const clean = (s: string | undefined, n: number) => (s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  const title = clean(b?.title, 80), note = clean(b?.note, 140);
  let sent = 0;
  for (const id of to) {
    const linked = await env.DB.prepare('SELECT 1 FROM follows WHERE (follower = ?1 AND followee = ?2) OR (follower = ?2 AND followee = ?1)').bind(u.id, id).first();
    if (!linked) continue;
    await notify(env, waitUntil, id, 'rec', u.id, {
      key, extra: JSON.stringify({ title, note }),
      push: { title: `🍜 ${u.name} sent you a noodle`, body: note ? `${title}: "${note}"` : `${u.name} reckons you should try ${title}.`, url: `/n/${key.startsWith('r-') ? key.slice(2) : ''}` },
    });
    sent++;
  }
  if (!sent) return bad('You can only send noodles to people you follow or who follow you.');
  return json({ ok: true, sent });
};
