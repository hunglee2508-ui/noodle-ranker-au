import { useState } from 'react';
import { t } from '../i18n';

const KEY = 'noodle-tips-seen';
const seen = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

/** Show all tips again (from the Me tab). */
export function resetTips() { try { localStorage.removeItem(KEY); } catch { /* private mode */ } }

/** A small one-time hint shown the first time someone meets a feature. "Got it" hides it for good. */
export function Tip({ id, icon = '💡', after, children }: { id: string; icon?: string; after?: string; children: React.ReactNode }) {
  // `after`: wait until that tip has been dismissed, so a new user sees one at a time.
  const [show, setShow] = useState(() => !seen().includes(id) && (!after || seen().includes(after)));
  if (!show) return null;
  const done = () => { try { localStorage.setItem(KEY, JSON.stringify([...seen(), id])); } catch { /* private mode */ } setShow(false); };
  return (
    <div className="coach" role="note">
      <span className="coach-icon" aria-hidden="true">{icon}</span>
      <p>{children}</p>
      <button onClick={done}>{t('Got it')}</button>
    </div>
  );
}
