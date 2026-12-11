/** Drawn icons for the three daily games, in Nood's style: soy-brown outline, broth cream, yolk, chilli.
 *  Pure SVG on a 48 grid so they stay sharp on any screen. Colours live in styles.css (.gi-*). */
export type Game = 'dle' | 'face' | 'hl';

/** Noodle-dle: Nood's bowl with a chilli question mark popping out of the noodles. */
function Dle() {
  return (
    <>
      <path className="gi-noodle" d="M10 27q2.8-4.4 5.6 0t5.6 0t5.6 0t5.6 0t5.6 0" />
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
  const stick = 'M21.2 2.5h5.6l-1.1 40.5a1.7 1.7 0 0 1-3.4 0z';
  const band = 'M21.3 7.5h5.4v3.6h-5.4z';
  return (
    <>
      <g transform="rotate(-40 24 24)"><path className="gi-stick" d={stick} /><path className="gi-stick-band" d={band} /></g>
      <g transform="rotate(40 24 24)"><path className="gi-stick b" d={stick} /><path className="gi-stick-band" d={band} /></g>
      <path className="gi-burst" d="M24 14.6L25.9 19.5L30.6 17.4L28.5 22.1L33.4 24L28.5 25.9L30.6 30.6L25.9 28.5L24 33.4L22.1 28.5L17.4 30.6L19.5 25.9L14.6 24L19.5 22.1L17.4 17.4L22.1 19.5Z" />
      <circle className="gi-burst-dot" cx="24" cy="24" r="2" />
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
      <path className="gi-up" d="M39 5.5l6.6 7.7h-4v6.8h-5.2v-6.8h-4z" />
      <path className="gi-down" d="M39 42.5l6.6-7.7h-4V28h-5.2v6.8h-4z" />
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
