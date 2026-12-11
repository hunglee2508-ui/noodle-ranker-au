import { useEffect, useState } from 'react';
import { t } from '../i18n';

const KEY = 'noodle-tips-seen';
const seen = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

let current: string | null = null;
const markSeen = (id: string) => { try { const s = seen(); if (!s.includes(id)) localStorage.setItem(KEY, JSON.stringify([...s, id])); } catch { /* private mode */ } };

/** Show all tips again (from the Me tab). */
export function resetTips() { try { localStorage.removeItem(KEY); } catch { /* private mode */ } }

/** A small one-time hint shown the first time someone meets a feature. "Got it" hides it for good. */
export function Tip({ id, icon = '💡', after, children }: { id: string; icon?: string; after?: string; children: React.ReactNode }) {
  // `after`: wait until that tip has been dismissed, so a new user sees one at a time.
  // One tip on screen at a time, and each tip shows once: it counts as seen the moment it appears.
  const [show, setShow] = useState(() => {
    if (seen().includes(id) || (after && !seen().includes(after))) return false;
    if (current && current !== id) return false;
    current = id;
    markSeen(id);
    return true;
  });
  useEffect(() => () => { if (current === id) current = null; }, [id]);
  if (!show) return null;
  const done = () => { if (current === id) current = null; setShow(false); };
  return (
    <div className="coach" role="note">
      <span className="coach-icon" aria-hidden="true">{icon}</span>
      <p>{children}</p>
      <button onClick={done}>{t('Got it')}</button>
    </div>
  );
}
