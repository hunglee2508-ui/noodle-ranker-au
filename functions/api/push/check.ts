import { type Env, json, bad } from '../_lib';
import { fromCron } from './_cron';

/** Sends nothing: only answers whether the caller passes the push timer lock. Used by the "Check push lock" job. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) =>
  (await fromCron(request, env)) ? json({ ok: true }) : bad('Not allowed.', 401);
