/** Drawn icons for the three daily games, in Nood's style: soy-brown outline, broth cream, yolk, chilli.
 *  Pure SVG on a 48 grid so they stay sharp on any screen. Colours live in styles.css (.gi-*). */
export type Game = 'dle' | 'face' | 'hl';

/** Noodle-dle: Nood's bowl with a chilli question mark popping out of the noodles. */
function Dle() {
  return (
    <>
      <path className="gi-noodle-edge" d="M9.5 26.5q2.9-5.6 5.8 0t5.8 0t5.8 0t5.8 0t5.8 0" />
      <path className="gi-noodle" d="M9.5 26.5q2.9-5.6 5.8 0t5.8 0t5.8 0t5.8 0t5.8 0" />
      <ellipse className="gi-foot" cx="24" cy="45.6" rx="8" ry="1.8" />
      <path className="gi-bowl" d="M7.5 29h33a16.5 15 0 0 1-33 0z" />
      <rect className="gi-rim" x="5" y="25.6" width="38" height="5" rx="2.5" />
      <path className="gi-band" d="M13.5 37.5q10.5 4 21 0" />
      <path className="gi-q-edge" d="M18.6 10.4a5.8 5.8 0 1 1 8.2 5.3c-1.7.8-2.7 2-2.7 3.7v.6" />
      <path className="gi-q" d="M18.6 10.4a5.8 5.8 0 1 1 8.2 5.3c-1.7.8-2.7 2-2.7 3.7v.6" />
      <circle className="gi-q-dot" cx="24.1" cy="24" r="2.3" />
    </>
  );
}

/** Face-off: two chopsticks crossed like swords, clashing in a yolk burst. */
function Face() {
  const stick = 'M20 2.5h8l-1.7 40.3a2.3 2.3 0 0 1-4.6 0z';
  const band = 'M20.2 7.5h7.6v4.4h-7.6z';
  return (
    <>
      <g transform="rotate(-38 24 24)"><path className="gi-stick" d={stick} /><path className="gi-stick-band" d={band} /></g>
      <g transform="rotate(38 24 24)"><path className="gi-stick b" d={stick} /><path className="gi-stick-band" d={band} /></g>
      <path className="gi-burst" d="M24.0 13.0L26.3 18.5L31.8 16.2L29.5 21.7L35.0 24.0L29.5 26.3L31.8 31.8L26.3 29.5L24.0 35.0L21.7 29.5L16.2 31.8L18.5 26.3L13.0 24.0L18.5 21.7L16.2 16.2L21.7 18.5Z" />
      <circle className="gi-burst-dot" cx="24" cy="24" r="2.6" />
    </>
  );
}

/** Higher or lower: a noodle packet with a price on it, and up and down arrows. */
function HigherLower() {
  return (
    <>
      <rect className="gi-pack" x="5.5" y="7" width="26" height="35" rx="3.5" />
      <path className="gi-crimp" d="M5.5 11.5h26M5.5 37.5h26M9 7.5v3.5M12.5 7.5v3.5M16 7.5v3.5M19.5 7.5v3.5M23 7.5v3.5M26.5 7.5v3.5M9 38v3.5M12.5 38v3.5M16 38v3.5M19.5 38v3.5M23 38v3.5M26.5 38v3.5" />
      <rect className="gi-pack-band" x="5.5" y="14" width="26" height="5" />
      <circle className="gi-tag" cx="18.5" cy="27.6" r="6.6" />
      <path className="gi-dollar" d="M21.4 25.1c-.7-1.2-5-1.5-5 .8 0 2.4 5.2 1.5 5.2 4 0 2.4-4.4 2.2-5.4.8M18.6 22.5v10.3" />
      <path className="gi-up" d="M39.2 4.5l7.2 8.4h-4.3v7.6h-5.8v-7.6H32z" />
      <path className="gi-down" d="M39.2 43.5l7.2-8.4h-4.3v-7.6h-5.8v7.6H32z" />
    </>
  );
}

export function GameIcon({ game, size = 36, className = '' }: { game: Game; size?: number; className?: string }) {
  return (
    <svg className={`game-icon gi-${game} ${className}`} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {game === 'dle' ? <Dle /> : game === 'face' ? <Face /> : <HigherLower />}
    </svg>
  );
}
