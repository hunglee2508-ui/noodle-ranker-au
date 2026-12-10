import type { Env } from './_lib';
import { pushKeys } from './push/_vapid';
import { deliver, parsePrefs } from './push/_deliver';

export type NotifKind = 'follow' | 'react' | 'rec';

interface Opts { key?: string | null; extra?: string | null; push: { title: string; body: string; url: string } }

/**
 * Tell someone a friend did something: store it for the bell in the app, then wake any
 * phone of theirs that turned on alerts. The same thing from the same person about the
 * same noodle within a day replaces the earlier one instead of piling up.
 */
export async function notify(env: Env, waitUntil: (p: Promise<unknown>) => void, userId: string, kind: NotifKind, actor: string, o: Opts) {
  if (!userId || userId === actor) return;
  const dayAgo = Date.now() - 86400_000;
  await env.DB.prepare('DELETE FROM notifs WHERE user_id = ? AND kind = ? AND actor = ? AND COALESCE(noodle_key, \'\') = ? AND created > ? AND kind != \'rec\'')
    .bind(userId, kind, actor, o.key ?? '', dayAgo).run();
  await env.DB.prepare('INSERT INTO notifs (user_id, kind, actor, noodle_key, extra, created) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(userId, kind, actor, o.key ?? null, o.extra ?? null, Date.now()).run();
  waitUntil(pushTo(env, userId, { ...o.push, tag: `friends-${kind}` }).catch(() => {}));
}

async function pushTo(env: Env, userId: string, msg: Record<string, string>) {
  const { results } = await env.DB.prepare('SELECT endpoint, prefs FROM push_subs WHERE user_id = ?').bind(userId).all<{ endpoint: string; prefs: string | null }>();
  const subs = results.filter((s) => parsePrefs(s.prefs).friends);
  if (!subs.length) return;
  const { pub, priv } = await pushKeys(env);
  for (const s of subs) await deliver(env, s.endpoint, parsePrefs(s.prefs), msg, pub, priv);
}
