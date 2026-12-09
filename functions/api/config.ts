import { type Env, json } from './_lib';
import { pushKeys } from './push/_vapid';

// Google sign-in client id is public by design (it appears in the page anyway).
const GOOGLE_CLIENT_ID = '';

/** Public settings the app needs at start-up. */
export const onRequestGet: PagesFunction<Env> = async ({ env }) =>
  json({ googleClientId: env.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID || null, vapidPublic: (await pushKeys(env)).pub }, 200, { 'cache-control': 'public, max-age=300' });
