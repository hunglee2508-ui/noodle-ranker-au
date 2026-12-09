// Rewrites the app's index.html with link-preview tags for one noodle or list,
// so a shared link shows a proper card in Messenger, iMessage, WhatsApp and Discord.
import type { Env } from './api/_lib';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export async function withPreview(env: Env, request: Request, tags: { title: string; description: string; image: string; url: string }) {
  const page = await env.ASSETS.fetch(new URL('/', request.url));
  const head = [
    '<base href="/">',
    `<meta property="og:title" content="${esc(tags.title)}">`,
    `<meta property="og:description" content="${esc(tags.description)}">`,
    `<meta property="og:image" content="${esc(tags.image)}">`,
    `<meta property="og:url" content="${esc(tags.url)}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Noodle Ranker AU">',
    '<meta name="twitter:card" content="summary_large_image">',
  ].join('');
  const out = new HTMLRewriter()
    .on('meta[property^="og:"]', { element: (e) => { e.remove(); } })
    .on('meta[name^="twitter:"]', { element: (e) => { e.remove(); } })
    .on('title', { element: (e) => { e.setInnerContent(tags.title); } })
    .on('head', { element: (e) => { e.prepend(head, { html: true }); } })
    .transform(page);
  return new Response(out.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
