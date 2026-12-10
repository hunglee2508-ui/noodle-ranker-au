// Adds the newer tables and columns on first use, so no one has to run SQL by hand.
// Safe to run many times: CREATE ... IF NOT EXISTS, and ALTER errors (column exists) are ignored.
import type { Env } from './_lib';

const BASE = [
  `CREATE TABLE IF NOT EXISTS users ( id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pw_hash TEXT NOT NULL, salt TEXT NOT NULL, created INTEGER NOT NULL )`,
  `CREATE TABLE IF NOT EXISTS sessions ( token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL )`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS userdata ( user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL )`,
  `CREATE TABLE IF NOT EXISTS checkins ( user_id TEXT NOT NULL, noodle_key TEXT NOT NULL, rating INTEGER NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (user_id, noodle_key) )`,
  `CREATE INDEX IF NOT EXISTS checkins_key ON checkins(noodle_key)`,
  `CREATE TABLE IF NOT EXISTS lists ( id TEXT PRIMARY KEY, user_id TEXT, name TEXT, data TEXT NOT NULL, created INTEGER NOT NULL )`,
  `CREATE TABLE IF NOT EXISTS submissions ( id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, barcode TEXT, brand TEXT NOT NULL, name TEXT NOT NULL, store TEXT, price REAL, count INTEGER, photo TEXT, created INTEGER NOT NULL )`,
  `CREATE INDEX IF NOT EXISTS submissions_barcode ON submissions(barcode)`,
  `CREATE TABLE IF NOT EXISTS attempts ( key TEXT PRIMARY KEY, n INTEGER NOT NULL, reset INTEGER NOT NULL )`,
];
const TABLES = [
  `CREATE TABLE IF NOT EXISTS reports (kind TEXT NOT NULL, item_id INTEGER NOT NULL, user_id TEXT NOT NULL, reason TEXT, created INTEGER NOT NULL, PRIMARY KEY (kind, item_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS bowls (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, noodle_key TEXT NOT NULL, photo TEXT NOT NULL, caption TEXT, hidden INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS bowls_key ON bowls(noodle_key)`,
  `CREATE TABLE IF NOT EXISTS votes (week TEXT NOT NULL, user_id TEXT NOT NULL, noodle_key TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (week, user_id))`,
  `CREATE TABLE IF NOT EXISTS follows (follower TEXT NOT NULL, followee TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (follower, followee))`,
  `CREATE INDEX IF NOT EXISTS follows_followee ON follows(followee)`,
  `CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, user_id TEXT, p256dh TEXT, auth TEXT, watch TEXT NOT NULL DEFAULT '[]', msg TEXT, sent TEXT NOT NULL DEFAULT '[]', created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS seen_prices (noodle_key TEXT NOT NULL, store TEXT NOT NULL, user_id TEXT NOT NULL, price REAL NOT NULL, count INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (noodle_key, store, user_id))`,
  `CREATE TABLE IF NOT EXISTS faceoff (day TEXT NOT NULL, voter TEXT NOT NULL, pick TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (day, voter))`,
  `CREATE TABLE IF NOT EXISTS reactions (owner TEXT NOT NULL, noodle_key TEXT NOT NULL, reactor TEXT NOT NULL, emoji TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (owner, noodle_key, reactor))`,
  `CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS notifs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, kind TEXT NOT NULL, actor TEXT NOT NULL, noodle_key TEXT, extra TEXT, created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS notifs_user ON notifs (user_id, created)`,
  `CREATE TABLE IF NOT EXISTS errors (id INTEGER PRIMARY KEY AUTOINCREMENT, message TEXT, where_ TEXT, agent TEXT, created INTEGER NOT NULL)`,
];
const COLUMNS = [
  `ALTER TABLE submissions ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN google_sub TEXT`,
  `ALTER TABLE users ADD COLUMN hide_public INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE push_subs ADD COLUMN nightly INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN handle TEXT`,
  `ALTER TABLE push_subs ADD COLUMN prefs TEXT`,
  `ALTER TABLE push_subs ADD COLUMN targets TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE push_subs ADD COLUMN pending INTEGER NOT NULL DEFAULT 0`,
];

let done: Promise<void> | null = null;
export function ensureSchema(env: Env) {
  done ??= (async () => {
    await env.DB.batch([...BASE, ...TABLES].map((s) => env.DB.prepare(s)));
    for (const s of COLUMNS) { try { await env.DB.prepare(s).run(); } catch { /* already there */ } }
    try { await env.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS users_google ON users(google_sub)').run(); } catch { /* ignore */ }
    try { await env.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS users_handle ON users(handle)').run(); } catch { /* ignore */ }
  })().catch((e) => { done = null; throw e; });
  return done;
}
