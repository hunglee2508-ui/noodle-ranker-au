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

  return (
    <div className="chart-wrap">
      <p className="chart-hint">
        {t('Top-left is the sweet spot: tasty and cheap. Bubble size = sodium. Tap a bubble to open it.')}
      </p>
      <ResponsiveContainer width="100%" height={340}>
        <ScatterChart margin={{ top: 10, right: 16, bottom: 30, left: 0 }}>
          <CartesianGrid stroke="#eadfcd" />
          <XAxis
            type="number" dataKey="x" name={t('Price')} unit="$" tickFormatter={(v) => `$${v}`}
            label={{ value: t('Price per pack (AUD)'), position: 'bottom', offset: 10, fontSize: 12 }}
            fontSize={12}
          />
          <YAxis type="number" dataKey="y" name={t('Taste')} domain={[0, 5]} fontSize={12} width={32} />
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
    </div>
  );
}
