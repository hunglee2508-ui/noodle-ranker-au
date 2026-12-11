import type { Env } from '../api/_lib';
import { withPreview } from '../_og';

/** /l/<list-id>: a shared shopping list, with a preview card. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) => {
  const id = String(params.id).replace(/[^a-f0-9]/g, '').slice(0, 24);
  const origin = new URL(request.url).origin;
  const row = await env.DB.prepare('SELECT name, data FROM lists WHERE id = ?').bind(id).first<{ name: string | null; data: string }>();
  if (!row) return Response.redirect(`${origin}/`, 302);
  let count = 0;
  try { count = (JSON.parse(row.data) as string[]).length; } catch { /* ignore */ }
  return withPreview(env, request, {
    title: row.name ? `${row.name}'s noodle shopping list` : 'A noodle shopping list',
    description: `${count} noodle${count === 1 ? '' : 's'} to grab. Tap to add them all to your own list.`,
    image: `${origin}/og-soy.png`,
    url: `${origin}/l/${id}`,
  });
};
