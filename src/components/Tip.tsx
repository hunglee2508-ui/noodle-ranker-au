import { useState } from 'react';
import { t } from '../i18n';
import { FIRST_OPEN } from '../popslot';

const KEY = 'noodle-tips-seen';
const seen = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

/** The one tip this visit gets. Tips never chain: a new one waits until the app is opened again. */
let thisVisit: string | null = null;
const markSeen = (id: string) => { try { const s = seen(); if (!s.includes(id)) localStorage.setItem(KEY, JSON.stringify([...s, id])); } catch { /* private mode */ } };

/** Show all tips again (from the Me tab). */
export function resetTips() { try { localStorage.removeItem(KEY); } catch { /* private mode */ } }

/** A small one-time hint shown the first time someone meets a feature. "Got it" hides it for good. */
export function Tip({ id, icon = '💡', after, children }: { id: string; icon?: string; after?: string; children: React.ReactNode }) {
  // `after`: only once that tip has been seen, so they come in a sensible order.
  // At most one tip per visit, and each tip shows once: it counts as seen the moment it appears.
  const [show, setShow] = useState(() => {
    if (FIRST_OPEN) return false; // the first open is the welcome screen's alone
    if (seen().includes(id) || (after && !seen().includes(after))) return false;
    if (thisVisit && thisVisit !== id) return false;
    thisVisit = id;
    markSeen(id);
    return true;
  });
  if (!show) return null;
  const done = () => setShow(false);
  return (
    <div className="coach" role="note">
      <span className="coach-icon" aria-hidden="true">{icon}</span>
      <p>{children}</p>
      <button onClick={done}>{t('Got it')}</button>
    </div>
  );
}
