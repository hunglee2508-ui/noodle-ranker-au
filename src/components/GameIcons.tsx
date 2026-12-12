/** Drawn icons for the three daily games, in Nood's style: soy-brown outline, broth cream, yolk, chilli.
 *  Pure SVG on a 48 grid so they stay sharp on any screen. Colours live in styles.css (.gi-*). */
export type Game = 'dle' | 'face' | 'hl';
/** The other cards on the Today row, drawn in the same style so the row reads as one set. */
export type TodayIconName = Game | 'notd' | 'flash' | 'tonight' | 'shops' | 'reel';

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

/** Noodle of the day: Nood's bowl with noodles lifted on chopsticks, under a yolk sun. */
function Notd() {
  return (
    <>
      <circle className="ti-sun" cx="13" cy="12" r="6" />
      <path className="ti-rays" d="M13 1.8v2.4M13 19.8v2.4M2.8 12h2.4M20.8 12h2.4M5.8 4.8l1.7 1.7M5.8 19.2l1.7-1.7M20.2 4.8l-1.7 1.7" />
      <path className="ti-stick-edge" d="M44 3.5L28.5 21M46.5 7.5L30.5 22.5" />
      <path className="ti-stick" d="M44 3.5L28.5 21M46.5 7.5L30.5 22.5" />
      <path className="gi-noodle-edge" d="M29.5 21.5q-3 2.2 0 4.4t0 4.4" />
      <path className="gi-noodle" d="M29.5 21.5q-3 2.2 0 4.4t0 4.4" />
      <ellipse className="gi-foot" cx="24" cy="45.6" rx="8" ry="1.8" />
      <path className="gi-bowl" d="M7.5 29h33a16.5 15 0 0 1-33 0z" />
      <rect className="gi-rim" x="5" y="25.6" width="38" height="5" rx="2.5" />
      <path className="gi-band" d="M13.5 37.5q10.5 4 21 0" />
    </>
  );
}

/** Flash deal: a yolk lightning bolt with a little chilli price tag. */
function Flash() {
  return (
    <>
      <path className="ti-speed" d="M3.5 17h7M2 24h6M3.5 31h5" />
      <path className="ti-bolt" d="M28.5 2.5L11.5 27h10.5l-4.5 18.5L37.5 19H26.5l6-16.5z" />
      <path className="ti-shine" d="M27 8.5l-7.5 11" />
      <g transform="rotate(-18 38 37)">
        <path className="ti-tag" d="M30.5 32.5h11.5l4 4.5-4 4.5H30.5z" />
        <circle className="ti-tag-hole" cx="33.6" cy="37" r="1.4" />
      </g>
    </>
  );
}

/** Tonight?: a pan with an egg frying, for cooking with what's in the fridge. */
function Tonight() {
  return (
    <>
      <path className="ti-handle" d="M33.5 33.5l10 10" />
      <ellipse className="gi-foot" cx="20" cy="45.4" rx="11" ry="1.8" />
      <circle className="ti-pan" cx="20" cy="24" r="17" />
      <circle className="ti-pan-in" cx="20" cy="24" r="12.6" />
      <path className="ti-white" d="M12.2 22.5c-1.4-5.2 3.8-9.6 8.6-7.8 3.6-1.4 7.8 1.6 7 5.6 2.6 3.2.2 8.6-4.4 8.4-3.6 3.4-10.2 1.8-10.4-2.6-1.6-.8-1.6-2.8-.8-3.6z" />
      <circle className="ti-yolk" cx="20.6" cy="22.8" r="4.4" />
      <circle className="ti-yolk-shine" cx="19.2" cy="21.4" r="1.2" />
      <path className="ti-steam" d="M14 9.5q-2-2.5 0-5M22 8q-2-2.5 0-5" />
    </>
  );
}

/** Open now: a little corner grocer with a striped awning, still open under the moon. */
function Shops() {
  return (
    <>
      <path className="ti-moon" d="M41.5 3.5a6.8 6.8 0 1 0 4.8 10.6 5.4 5.4 0 0 1-4.8-10.6z" />
      <ellipse className="gi-foot" cx="22" cy="45.6" rx="17" ry="1.8" />
      <rect className="ti-shop" x="7" y="20" width="30" height="24" rx="1.5" />
      <rect className="ti-door" x="11.5" y="27" width="8.5" height="17" rx="1" />
      <rect className="ti-window" x="23.5" y="27" width="9.5" height="8.5" rx="1" />
      <path className="ti-awning" d="M4.5 13.5h35v7.5a3.5 3.5 0 0 1-7 0 3.5 3.5 0 0 1-7 0 3.5 3.5 0 0 1-7 0 3.5 3.5 0 0 1-7 0 3.5 3.5 0 0 1-7 0z" />
      <path className="ti-stripes" d="M11.5 14.5v6.5M25.5 14.5v6.5" />
      <path className="ti-stripes b" d="M18.5 14.5v6.5M32.5 14.5v6.5" />
    </>
  );
}

/** Newest reel: a phone playing a short video. */
function Reel() {
  return (
    <>
      <ellipse className="gi-foot" cx="24" cy="45.6" rx="9" ry="1.8" />
      <rect className="ti-phone" x="11.5" y="2.5" width="25" height="42" rx="5.5" />
      <rect className="ti-screen" x="14.5" y="7.5" width="19" height="30" rx="2" />
      <circle className="ti-play-bg" cx="24" cy="22.5" r="7" />
      <path className="ti-play" d="M21.6 18.6l6.4 3.9-6.4 3.9z" />
      <path className="ti-bar" d="M17 34h14" />
      <path className="ti-bar-on" d="M17 34h6" />
      <circle className="ti-home" cx="24" cy="41" r="1.3" />
    </>
  );
}

/** Any Today card's icon. */
export function TodayIcon({ name, size = 36 }: { name: TodayIconName; size?: number }) {
  if (name === 'dle' || name === 'face' || name === 'hl') return <GameIcon game={name} size={size} />;
  const Body = { notd: Notd, flash: Flash, tonight: Tonight, shops: Shops, reel: Reel }[name];
  return (
    <svg className={`game-icon ti-${name}`} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <Body />
    </svg>
  );
}
