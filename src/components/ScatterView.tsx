import { t } from '../i18n';
import {
  CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from 'recharts';
import type { ScoredNoodle } from '../types';

export default function ScatterView({
  data, onPick,
}: { data: ScoredNoodle[]; onPick: (n: ScoredNoodle) => void }) {
  const points = data
    .filter((n) => n.scores.unitPrice != null && n.taste_rating != null)
    .map((n) => ({
      x: Number(n.scores.unitPrice!.toFixed(2)),
      y: n.taste_rating!,
      z: n.nutrition_per_pack.sodium_mg ?? 1000,
      n,
    }));

  // The bubbles overlap in the cheap-and-tasty corner, so the best few are also listed as buttons under the chart.
  const sweet = points
    .filter((p) => p.y >= 3.75 && p.x > 0)
    .sort((a, b) => b.y / Math.max(b.x, 0.5) - a.y / Math.max(a.x, 0.5))
    .slice(0, 5);

  return (
    <div className="chart-wrap">
      <p className="chart-hint">
        {t('Top-left is the sweet spot: tasty and cheap. Bubble size = sodium. Tap a bubble to open it.')}
      </p>
      <ResponsiveContainer width="100%" height={340}>
        <ScatterChart margin={{ top: 10, right: 16, bottom: 30, left: 4 }} accessibilityLayer>
          <CartesianGrid stroke="#eadfcd" />
          <XAxis
            type="number" dataKey="x" name={t('Price')} tickFormatter={(v) => `$${v}`}
            label={{ value: t('Price per pack (AUD)'), position: 'bottom', offset: 10, fontSize: 12 }}
            fontSize={12}
          />
          <YAxis
            type="number" dataKey="y" name={t('Taste')} domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} allowDecimals={false} fontSize={12} width={44}
            label={{ value: t('Taste out of 5'), angle: -90, position: 'insideLeft', offset: 10, fontSize: 12, style: { textAnchor: 'middle' } }}
          />
          <ZAxis type="number" dataKey="z" range={[40, 400]} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ payload }) => {
              const p = payload?.[0]?.payload as (typeof points)[number] | undefined;
              if (!p) return null;
              return (
                <div className="tip">
                  <b>{p.n.brand} {p.n.name}</b>
                  <div>${p.x.toFixed(2)} · {p.y}/5 · {p.n.nutrition_per_pack.sodium_mg ?? '?'} {t('mg sodium')}</div>
                </div>
              );
            }}
          />
          <Scatter
            data={points}
            fill="#d9381e"
            fillOpacity={0.65}
            onClick={(d: { payload?: { n: ScoredNoodle } }) => d.payload && onPick(d.payload.n)}
          />
        </ScatterChart>
      </ResponsiveContainer>
      {sweet.length > 0 && (
        <div className="chart-sweet">
          <h4>{t('Sweet spot: tasty for the price')}</h4>
          <ol>
            {sweet.map((p) => (
              <li key={p.n.id}>
                <button type="button" onClick={() => onPick(p.n)}>
                  <small>{p.n.brand.replace(/\s*\(.*\)\s*/, '')}</small><b>{p.n.name}</b>
                  <span>${p.x.toFixed(2)} · {p.y}/5</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
