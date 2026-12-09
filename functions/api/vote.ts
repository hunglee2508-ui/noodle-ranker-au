import { type Env, json, bad, body, currentUser, sameOrigin } from './_lib';
import { weekId, lastWeekId } from '../../src/week';

const tally = async (env: Env, week: string) => {
  const { results } = await env.DB.prepare('SELECT noodle_key AS k, COUNT(*) AS n FROM votes WHERE week = ? GROUP BY noodle_key ORDER BY n DESC').bind(week).all<{ k: string; n: number }>();
  return Object.fromEntries(results.map((r) => [r.k, r.n]));
};

/** This week's vote counts, my vote, and last week's winner. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(request, env);
  const week = weekId(), last = lastWeekId();
  const [counts, lastCounts] = await Promise.all([tally(env, week), tally(env, last)]);
  const mine = u ? await env.DB.prepare('SELECT noodle_key FROM votes WHERE week = ? AND user_id = ?').bind(week, u.id).first<string>('noodle_key') : null;
  const winner = Object.entries(lastCounts)[0] ?? null;
  return json({ week, counts, mine, lastWeek: last, winner: winner ? { key: winner[0], votes: winner[1] } : null });
};

/** Vote (or change my vote) for this week. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in to vote.', 401);
  const b = await body<{ key?: string }>(request);
  const key = (b?.key ?? '').slice(0, 120);
  if (!/^r-[\w-]+$/.test(key)) return bad('Bad noodle.');
  await env.DB.prepare('INSERT INTO votes (week, user_id, noodle_key, created) VALUES (?, ?, ?, ?) ON CONFLICT(week, user_id) DO UPDATE SET noodle_key = excluded.noodle_key, created = excluded.created')
    .bind(weekId(), u.id, key, Date.now()).run();
  return json({ ok: true, counts: await tally(env, weekId()), mine: key });
};
