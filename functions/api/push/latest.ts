import { type Env, json, body } from '../_lib';

/** The service worker calls this when woken, to learn what to show. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const b = await body<{ endpoint?: string }>(request);
  const row = b?.endpoint ? await env.DB.prepare('SELECT msg FROM push_subs WHERE endpoint = ?').bind(b.endpoint).first<string>('msg') : null;
  return json(row ? JSON.parse(row) : { title: '🍜 Noodle Ranker', body: 'Your saved noodles have news.', url: '/' });
};
