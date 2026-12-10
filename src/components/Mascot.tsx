/** Nood, the little noodle bowl. Moods: happy, sleepy, spicy, confused, party. Pure SVG + CSS. */
export type Mood = 'happy' | 'sleepy' | 'spicy' | 'confused' | 'party';

export function Mascot({ mood = 'happy', size = 84, className = '' }: { mood?: Mood; size?: number; className?: string }) {
  const eyes = {
    happy: <><path d="M37 50q4-5 8 0" /><path d="M55 50q4-5 8 0" /></>,
    sleepy: <><path d="M36 51h9" /><path d="M55 51h9" /></>,
    spicy: <><path d="M36 47l9 4" /><path d="M64 47l-9 4" /></>,
    confused: <><circle cx="41" cy="50" r="3" className="fill" /><path d="M55 48q4 4 8 0" /></>,
    party: <><path d="M36 52q5-7 10 0" /><path d="M54 52q5-7 10 0" /></>,
  }[mood];
  const mouth = {
    happy: <path d="M44 60q6 6 12 0" />,
    sleepy: <circle cx="50" cy="61" r="2.5" />,
    spicy: <path d="M43 60q7-5 14 0" />,
    confused: <path d="M44 61q3-3 6 0t6 0" />,
    party: <path d="M42 58q8 10 16 0z" className="fill-red" />,
  }[mood];
  return (
    <svg className={`mascot m-${mood} ${className}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {/* steam / extras */}
      {mood !== 'sleepy' && <g className="m-steam"><path d="M38 22q-5-6 0-12" /><path d="M50 20q-5-6 0-12" /><path d="M62 22q-5-6 0-12" /></g>}
      {mood === 'sleepy' && <text x="66" y="24" className="m-z">z</text>}
      {mood === 'spicy' && <g className="m-sweat"><path d="M80 40q4 6 0 9q-4-3 0-9z" /></g>}
      {mood === 'confused' && <text x="72" y="28" className="m-q">?</text>}
      {mood === 'party' && <g className="m-confetti"><rect x="14" y="20" width="5" height="8" /><rect x="80" y="16" width="5" height="8" /><rect x="74" y="30" width="4" height="7" /></g>}
      {/* noodles + chopsticks */}
      <path className="m-noodle" d="M30 36q5 8 10 0t10 0t10 0t10 0" />
      <path className="m-stick" d="M60 8L80 40" /><path className="m-stick" d="M68 6L84 38" />
      {/* bowl */}
      <path className="m-bowl" d="M18 40h64q0 34-32 40q-32-6-32-40z" />
      <path className="m-rim" d="M16 40h68" />
      <path className="m-band" d="M24 70q26 10 52 0" />
      <g className="m-face">{eyes}{mouth}</g>
      {(mood === 'happy' || mood === 'party') && <><circle cx="33" cy="58" r="3.5" className="m-blush" /><circle cx="67" cy="58" r="3.5" className="m-blush" /></>}
    </svg>
  );
}
