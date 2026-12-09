import { type Env, json, bad, body, currentUser, limited, ip, sameOrigin } from './_lib';
import { dayId } from '../../src/daily';

const tally = async (env: Env, day: string) => {
  const { results } = await env.DB.prepare('SELECT pick AS k, COUNT(*) AS n FROM faceoff WHERE day = ? GROUP BY pick').bind(day).all<{ k: string; n: number }>();
  return Object.fromEntries(results.map((r) => [r.k, r.n]));
};

/**
 * Daily face-off: two noodles, one vote per person (or phone) per day.
 * GET ?device=<id>  -> today's counts, my pick, and the last 7 days' winners
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(request, env);
  const device = (new URL(request.url).searchParams.get('device') ?? '').replace(/[^a-f0-9]/g, '').slice(0, 32);
  const day = dayId();
  const voter = u ? u.id : device ? `d:${device}` : null;
  const mine = voter ? await env.DB.prepare('SELECT pick FROM faceoff WHERE day = ? AND voter = ?').bind(day, voter).first<string>('pick') : null;
  const { results } = await env.DB.prepare(`SELECT day, pick AS k, COUNT(*) AS n FROM faceoff WHERE day >= ? AND day < ? GROUP BY day, pick ORDER BY day DESC, n DESC`)
    .bind(dayId(Date.now() - 7 * 86400_000), day).all<{ day: string; k: string; n: number }>();
  const winners: { day: string; k: string; n: number }[] = [];
  for (const r of results) if (!winners.some((w) => w.day === r.day)) winners.push(r);
  return json({ day, counts: await tally(env, day), mine, winners });
};

/** Vote: { key, device } — signed-in people vote as themselves, others by a random phone id. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  if (await limited(env, `face:${ip(request)}`, 40, 86400)) return bad('Too many votes from here today.', 429);
  const u = await currentUser(request, env);
  const b = await body<{ key?: string; device?: string }>(request);
  const key = (b?.key ?? '').slice(0, 120);
  const device = (b?.device ?? '').replace(/[^a-f0-9]/g, '').slice(0, 32);
  if (!/^r-[\w-]+$/.test(key)) return bad('Bad noodle.');
  const voter = u ? u.id : device.length >= 16 ? `d:${device}` : null;
  if (!voter) return bad('Missing device id.');
  const day = dayId();
  await env.DB.prepare('INSERT INTO faceoff (day, voter, pick, created) VALUES (?, ?, ?, ?) ON CONFLICT(day, voter) DO UPDATE SET pick = excluded.pick, created = excluded.created')
    .bind(day, voter, key, Date.now()).run();
  return json({ ok: true, counts: await tally(env, day), mine: key });
};
