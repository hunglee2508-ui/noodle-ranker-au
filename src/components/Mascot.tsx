import { useState } from 'react';
import { haptic } from '../haptics';
import { createPortal } from 'react-dom';
/** Nood, the little noodle bowl. Moods: happy, sleepy, spicy, confused, party. Pure SVG + CSS, all soft round shapes. */
export type Mood = 'happy' | 'sleepy' | 'spicy' | 'confused' | 'party';

/** Big round eyes with a shine; the mood changes the lids and mouth. */
function Face({ mood }: { mood: Mood }) {
  const eye = (cx: number) => {
    if (mood === 'sleepy') return <path key={cx} d={`M${cx - 6} 62q6 5 12 0`} className="m-line" />;
    if (mood === 'party') return <path key={cx} d={`M${cx - 6} 64q6-8 12 0`} className="m-line" />;
    return (
      <g key={cx} className="m-eye">
        <ellipse cx={cx} cy={61} rx={6} ry={mood === 'confused' && cx > 60 ? 4.5 : 7} className="m-pupil" />
        <circle cx={cx + 2} cy={58} r={2.2} className="m-shine" />
        <circle cx={cx - 2} cy={64} r={1} className="m-shine" />
      </g>
    );
  };
  const mouth = {
    happy: <path d="M54 72q6 6 12 0" className="m-line" />,
    sleepy: <ellipse cx={60} cy={73} rx={3} ry={2.5} className="m-mouth" />,
    spicy: <><ellipse cx={60} cy={73} rx={5} ry={4} className="m-mouth" /><path d="M58 74q2 5 4 0" className="m-tongue" /></>,
    confused: <path d="M54 73q3-3 6 0t6 0" className="m-line" />,
    party: <path d="M52 70q8 11 16 0z" className="m-mouth" />,
  }[mood];
  return (
    <g className="m-face">
      {eye(46)}{eye(74)}
      {mouth}
      <ellipse cx={37} cy={71} rx={6} ry={3.5} className="m-blush" />
      <ellipse cx={83} cy={71} rx={6} ry={3.5} className="m-blush" />
      {mood === 'spicy' && <path d="M40 50q6-4 12-1M80 50q-6-4-12-1" className="m-line thin" />}
    </g>
  );
}

export function Mascot({ mood = 'happy', size = 84, className = '' }: { mood?: Mood; size?: number; className?: string }) {
  return (
    <svg className={`mascot m-${mood} ${className}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      {/* extras around Nood */}
      {mood !== 'sleepy' && mood !== 'spicy' && (
        <g className="m-steam"><path d="M42 26q-5-6 0-12" /><path d="M60 22q-5-6 0-12" /><path d="M78 26q-5-6 0-12" /></g>
      )}
      {mood === 'sleepy' && <g className="m-z"><text x="88" y="30">z</text><text x="98" y="18" className="small">z</text></g>}
      {mood === 'spicy' && <g className="m-sweat"><path d="M100 50q5 7 0 11q-5-4 0-11z" /></g>}
      {mood === 'spicy' && <g className="m-fire"><path d="M50 22q-4-10 4-16q0 8 6 10q2-6 0-10q10 6 6 16q-8 6-16 0z" /></g>}
      {mood === 'confused' && <text x="92" y="34" className="m-q">?</text>}
      {mood === 'party' && (
        <g className="m-confetti">
          <circle cx="16" cy="30" r="4" /><circle cx="104" cy="22" r="4" /><circle cx="96" cy="40" r="3" /><circle cx="24" cy="48" r="3" />
        </g>
      )}
      {/* chopsticks resting in the bowl, rounded ends */}
      <g className="m-sticks"><rect x="70" y="6" width="7" height="50" rx="3.5" transform="rotate(28 73 31)" /><rect x="80" y="10" width="7" height="48" rx="3.5" transform="rotate(34 83 34)" /></g>
      {/* noodles: soft curls peeking over the rim */}
      <path className="m-noodle" d="M28 44q6-10 12 0t12 0t12 0t12 0t12 0" />
      <path className="m-noodle b" d="M34 44q5-7 10 0t10 0t10 0t10 0t10 0" />
      {/* round bowl with a little foot */}
      <ellipse className="m-foot" cx="60" cy="104" rx="20" ry="6" />
      <path className="m-bowl" d="M14 46h92a46 46 0 0 1-46 54a46 46 0 0 1-46-54z" />
      <rect className="m-rim" x="10" y="40" width="100" height="10" rx="5" />
      <path className="m-band" d="M24 84q36 12 72 0" />
      <Face mood={mood} />
    </svg>
  );
}

const LINES = ['Hungry?', 'Slurp time!', "Today's Noodle-dle is a tricky one", 'Spicy or safe?', 'I smell a deal…', 'One more pack?', 'Add an egg. Trust me.'];

/** Nood sitting in the header: sleepy late at night, otherwise happy. Tap him to chat. */
export function HeaderNood({ say, size = 56, className = '' }: { say: (en: string) => string; size?: number; className?: string }) {
  const h = new Date().getHours();
  const [line, setLine] = useState<string | null>(null);
  const [hop, setHop] = useState(0);
  const mood: Mood = line ? 'party' : h >= 23 || h < 6 ? 'sleepy' : 'happy';
  return (
    <button className={`hero-nood ${className}`} key={hop} aria-label="Nood"
      onClick={() => { haptic(8); setHop((x) => x + 1); setLine(LINES[Math.floor(Math.random() * LINES.length)]); window.setTimeout(() => setLine(null), 2600); }}>
      {/* Small Nood sits inside a clipped header, so his speech bubble is drawn at the page level. */}
      {line && (className.includes('small')
        ? createPortal(<span className="nood-bubble floating">{say(line)}</span>, document.body)
        : <span className="nood-bubble">{say(line)}</span>)}
      <Mascot mood={mood} size={size} />
    </button>
  );
}
