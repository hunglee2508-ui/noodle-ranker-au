import { t } from '../i18n';

/** A little bowl that drops in from the top while you pull down, filling with broth.
 *  Full bowl = let go to refresh. It floats over the page instead of pushing it down,
 *  so it never fights iPhone Safari's own bounce. */
export default function PullIndicator({ pull, busy }: { pull: number; busy: boolean }) {
  if (!pull && !busy) return null;
  const fill = busy ? 1 : Math.min(1, pull / 70);
  const ready = fill >= 1;
  // Broth top: y 36 (empty) up to 20 (full). Clipped to the bowl, so it only shows inside.
  const top = 36 - fill * 16;
  const drop = busy ? 64 : Math.min(64, pull * 0.9);
  return (
    <div className={`ptr ${ready ? 'ready' : ''} ${busy ? 'busy' : ''}`} style={{ transform: `translate(-50%, ${drop - 60}px)`, opacity: busy ? 1 : Math.min(1, pull / 30) }} role="status" aria-live="polite">
      <svg className="ptr-bowl" viewBox="0 0 48 44" aria-hidden="true">
        <defs><clipPath id="ptr-clip"><path d="M5 19h38a19 18 0 0 1-38 0z" /></clipPath></defs>
        {busy && <g className="ptr-steam"><path d="M17 14c-2-3 2-5 0-8" /><path d="M24 14c-2-3 2-5 0-8" /><path d="M31 14c-2-3 2-5 0-8" /></g>}
        <g clipPath="url(#ptr-clip)">
          <rect className="ptr-broth" x="0" y={top} width="48" height="30" />
          {ready && <path className="ptr-noodles" d="M9 24c3 3 5-3 8 0s5-3 8 0 5-3 8 0 5-3 7 0" />}
        </g>
        <path className="ptr-rim" d="M5 19h38a19 18 0 0 1-38 0z" />
        <path className="ptr-sticks" d="M28 18 42 3M33 19 46 7" style={{ opacity: ready ? 1 : 0 }} />
      </svg>
      <small>{busy ? t('Checking for deals…') : ready ? t('Let go to refresh') : t('Pull to refresh')}</small>
    </div>
  );
}
