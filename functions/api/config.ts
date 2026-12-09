import { type Env, json } from './_lib';
import { pushKeys } from './push/_vapid';

// Google sign-in client id is public by design (it appears in the page anyway).
export const GOOGLE_CLIENT_ID = '487551697611-pp7peiv479mlecgfc1ubnp81hh3hgv8m.apps.googleusercontent.com';

/** Public settings the app needs at start-up. */
export const onRequestGet: PagesFunction<Env> = async ({ env }) =>
  json({ googleClientId: env.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID || null, vapidPublic: (await pushKeys(env)).pub }, 200, { 'cache-control': 'public, max-age=300' });
