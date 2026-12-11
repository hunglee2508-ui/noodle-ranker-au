import { type Env, json, bad, body, currentUser, sameOrigin, limited } from './_lib';
import { notify } from './_notify';
import { dayId } from '../../src/daily';

/** Unix ms of midnight in Sydney at the start of a day id (tries both offsets, keeps the one that lands on that day). */
const sydneyMidnight = (day: string) => {
  for (const off of ['+11:00', '+10:00']) { const ms = Date.parse(`${day}T00:00:00${off}`); if (dayId(ms) === day && dayId(ms - 1) !== day) return ms; }
  return Date.parse(`${day}T00:00:00+10:00`);
};

const MONTH = 30 * 86400_000;

/**
 * GET              -> top tasters (last 30 days) + who I follow with their latest ratings
 * GET ?user=<id>   -> one person's public profile (name + recent ratings)
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(request, env);
  const who = new URL(request.url).searchParams.get('user');
  if (who) {
    const p = await env.DB.prepare('SELECT id, name, handle FROM users WHERE id = ? AND hide_public = 0').bind(who.slice(0, 40)).first<{ id: string; name: string; handle: string | null }>();
    if (!p) return bad('Not found.', 404);
    const { results } = await env.DB.prepare('SELECT noodle_key AS k, rating, updated FROM checkins WHERE user_id = ? ORDER BY updated DESC LIMIT 30').bind(p.id).all();
    const following = u ? !!(await env.DB.prepare('SELECT 1 FROM follows WHERE follower = ? AND followee = ?').bind(u.id, p.id).first()) : false;
    const followers = await env.DB.prepare('SELECT COUNT(*) AS n FROM follows WHERE followee = ?').bind(p.id).first<number>('n');
    const followsMe = u ? !!(await env.DB.prepare('SELECT 1 FROM follows WHERE follower = ? AND followee = ?').bind(p.id, u.id).first()) : false;
    return json({ id: p.id, name: p.name, handle: p.handle, ratings: results, following, followsMe, followers, me: u?.id === p.id });
  }
  const top = await env.DB.prepare(`SELECT u.id, u.name, COUNT(*) AS n FROM checkins c JOIN users u ON u.id = c.user_id
    WHERE c.updated > ? AND u.hide_public = 0 GROUP BY u.id ORDER BY n DESC LIMIT 10`).bind(Date.now() - MONTH).all();
  let friends: unknown[] = [];
  let crew: unknown[] = [];
  let people: unknown[] = [];
  if (u) {
    // Everyone I follow or who follows me, with whether it goes both ways.
    const pp = await env.DB.prepare(`SELECT u.id, u.name, u.handle,
        EXISTS(SELECT 1 FROM follows a WHERE a.follower = ?1 AND a.followee = u.id) AS following,
        EXISTS(SELECT 1 FROM follows b WHERE b.follower = u.id AND b.followee = ?1) AS follows_me,
        (SELECT MAX(c.updated) FROM checkins c WHERE c.user_id = u.id) AS active
      FROM users u WHERE u.id IN (SELECT followee FROM follows WHERE follower = ?1 UNION SELECT follower FROM follows WHERE followee = ?1)
      ORDER BY following DESC, active DESC LIMIT 60`).bind(u.id).all();
    people = pp.results;
    const { results } = await env.DB.prepare(`SELECT u.id, u.name, c.noodle_key AS k, c.rating, c.updated,
        (SELECT GROUP_CONCAT(r.emoji, '') FROM reactions r WHERE r.owner = u.id AND r.noodle_key = c.noodle_key) AS reacts,
        (SELECT r.emoji FROM reactions r WHERE r.owner = u.id AND r.noodle_key = c.noodle_key AND r.reactor = ?) AS mine
      FROM follows f JOIN users u ON u.id = f.followee LEFT JOIN checkins c ON c.user_id = u.id
      WHERE f.follower = ? AND u.hide_public = 0 ORDER BY c.updated DESC LIMIT 40`).bind(u.id, u.id).all();
    friends = results;
    // Crew battle: you and the people you follow, new noodles rated this month.
    const monthStart = sydneyMidnight(`${dayId().slice(0, 7)}-01`);
    const c = await env.DB.prepare(`SELECT u.id, u.name, COUNT(c.noodle_key) AS n FROM users u
        LEFT JOIN checkins c ON c.user_id = u.id AND c.updated >= ?
      WHERE u.id = ? OR u.id IN (SELECT followee FROM follows WHERE follower = ?)
      GROUP BY u.id ORDER BY n DESC LIMIT 20`).bind(monthStart, u.id, u.id).all();
    crew = c.results;
  }
  return json({ top: top.results, friends, crew, people, me: u?.id ?? null });
};

/** Follow or unfollow someone: { id, follow: true|false }. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  if (!sameOrigin(request)) return bad('Bad origin', 403);
  const u = await currentUser(request, env);
  if (!u) return bad('Sign in to follow people.', 401);
  const b = await body<{ id?: string; follow?: boolean }>(request);
  const id = (b?.id ?? '').slice(0, 40);
  if (!id || id === u.id) return bad('Bad request.');
  if (b?.follow === false) await env.DB.prepare('DELETE FROM follows WHERE follower = ? AND followee = ?').bind(u.id, id).run();
  else {
    const exists = await env.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first();
    if (!exists) return bad('Not found.', 404);
    if (await limited(env, `follow:${u.id}`, 120, 86400)) return bad('Slow down.', 429);
    const r = await env.DB.prepare('INSERT OR IGNORE INTO follows (follower, followee, created) VALUES (?, ?, ?)').bind(u.id, id, Date.now()).run();
    if (r.meta.changes) {
      const back = await env.DB.prepare('SELECT 1 FROM follows WHERE follower = ? AND followee = ?').bind(id, u.id).first();
      await notify(env, waitUntil, id, 'follow', u.id, {
        extra: back ? 'back' : null,
        push: back
          ? { title: '🤝 New noodle mate', body: `${u.name} followed you back. You're friends now.`, url: `/u/${u.id}` }
          : { title: '👋 New follower', body: `${u.name} followed you on Noodle Ranker. Follow back?`, url: `/u/${u.id}` },
      });
    }
  }
  return json({ ok: true });
};
