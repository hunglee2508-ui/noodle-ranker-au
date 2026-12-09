import { t } from '../i18n';
/** The bowl that drops in while you pull down to refresh. */
export default function PullIndicator({ pull, busy }: { pull: number; busy: boolean }) {
  if (!pull && !busy) return null;
  const ready = pull >= 70;
  return (
    <div className="ptr" style={{ height: pull }} aria-live="polite">
      <span className={`ptr-bowl ${busy ? 'spin' : ''}`} style={{ transform: busy ? undefined : `rotate(${pull * 3}deg) scale(${0.6 + Math.min(pull, 70) / 175})` }}>🍜</span>
      <small>{busy ? t('Checking for deals…') : ready ? t('Let go to refresh') : t('Pull to refresh')}</small>
    </div>
  );
}
