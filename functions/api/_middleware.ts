import type { Env } from './_lib';
import { ensureSchema } from './_schema';

/** Runs before every /api route: make sure the database has the newer tables. */
export const onRequest: PagesFunction<Env> = async ({ env, next }) => {
  try { await ensureSchema(env); } catch { /* the route itself will report a DB error */ }
  return next();
};
