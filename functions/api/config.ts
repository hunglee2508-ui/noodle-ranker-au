import { type Env, json } from './_lib';

/** Public settings the app needs at start-up. */
export const onRequestGet: PagesFunction<Env> = async ({ env }) =>
  json({ googleClientId: env.GOOGLE_CLIENT_ID ?? null, vapidPublic: env.VAPID_PUBLIC ?? null }, 200, { 'cache-control': 'public, max-age=300' });
