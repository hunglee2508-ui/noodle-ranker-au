import type { ScoredNoodle } from '../types';
import { t } from '../i18n';

interface List {
  title: string;
  blurb: string;
  filter: (n: ScoredNoodle) => boolean;
  score: (n: ScoredNoodle) => number | null;
  show: (n: ScoredNoodle) => string;
}

// A noodle with no known price says so, never a dangling " ·".
const money = (x: number | null) => (x == null ? t('no price yet') : `$${x.toFixed(2)}`);
const overall = (n: ScoredNoodle) => n.scores.overall;
const showOverall = (n: ScoredNoodle) => `${n.scores.overall ?? '–'} · ${money(n.scores.unitPrice)}`;
const tasteThenPrice = (n: ScoredNoodle) => `${n.taste_rating ?? '–'}/5 · ${money(n.scores.unitPrice)}`;

const LISTS: List[] = [
  { title: 'Best overall', blurb: 'Taste, value and health weighted equally.', filter: () => true, score: overall, show: showOverall },
  { title: 'Best soup noodles', blurb: 'Classic soupy packs.', filter: (n) => n.style === 'soup' && n.format !== 'cup', score: overall, show: showOverall },
  { title: 'Best dry noodles', blurb: 'Mi goreng style: drain, toss, eat.', filter: (n) => n.style === 'dry', score: overall, show: showOverall },
  { title: 'Best stir-fry', blurb: 'Buldak, jjajang, yakisoba.', filter: (n) => n.style === 'stir-fry', score: overall, show: showOverall },
  { title: 'Best cup', blurb: 'Just add hot water.', filter: (n) => n.format === 'cup', score: overall, show: showOverall },
  { title: 'Best spicy 🌶🌶🌶+', blurb: 'Tastiest of the properly hot ones, 3 chillies and up.', filter: (n) => n.spice >= 3, score: (n) => n.scores.taste, show: tasteThenPrice },
  { title: 'Best under $1 a pack', blurb: 'Tastiest at a buck or less.', filter: (n) => n.scores.unitPrice != null && n.scores.unitPrice <= 1, score: (n) => n.scores.taste, show: tasteThenPrice },
  { title: 'Healthiest', blurb: 'Least salt in a whole pack, then saturated fat and energy.', filter: () => true, score: (n) => n.scores.health, show: (n) => t('{n} mg sodium a pack', { n: n.nutrition_per_pack.sodium_mg ?? '?' }) },
  { title: 'Best Korean', blurb: '', filter: (n) => n.origin === 'South Korea', score: overall, show: showOverall },
  { title: 'Best Indonesian', blurb: '', filter: (n) => n.origin === 'Indonesia', score: overall, show: showOverall },
  { title: 'Best Thai & Malaysian', blurb: '', filter: (n) => n.origin === 'Thailand' || n.origin === 'Malaysia' || n.origin === 'Singapore', score: overall, show: showOverall },
  { title: 'Best Japanese', blurb: '', filter: (n) => n.origin === 'Japan', score: overall, show: showOverall },
  { title: 'Best Chinese, Taiwanese & HK', blurb: 'Kang Shi Fu, Tang Daren, Man Han and co.', filter: (n) => ['China', 'Taiwan', 'Hong Kong'].includes(n.origin), score: overall, show: showOverall },
  { title: 'Best chicken', blurb: '', filter: (n) => n.flavour === 'Chicken', score: overall, show: showOverall },
  { title: 'Best beef', blurb: '', filter: (n) => n.flavour === 'Beef', score: overall, show: showOverall },
  { title: 'Best tom yum', blurb: '', filter: (n) => n.flavour === 'Tom yum', score: overall, show: showOverall },
  { title: 'Best cheesy & creamy', blurb: '', filter: (n) => n.flavour === 'Cheese & creamy', score: overall, show: showOverall },
];

export default function BestOfView({ data, onPick }: { data: ScoredNoodle[]; onPick: (n: ScoredNoodle) => void }) {
  return (
    <div className="bestof">
      {LISTS.map((l) => {
        const top = data
          .filter((n) => l.filter(n) && l.score(n) != null)
          .sort((a, b) => (l.score(b) ?? 0) - (l.score(a) ?? 0))
          .slice(0, 3);
        if (!top.length) return null;
        return (
          <section key={l.title} className="best">
            <h3>{t(l.title)}</h3>
            {l.blurb && <p>{t(l.blurb)}</p>}
            <ol>
              {top.map((n, i) => (
                <li key={n.id} role="button" tabIndex={0} onClick={() => onPick(n)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(n); } }}>
                  <span className={`medal m${i + 1}`}>{i + 1}</span>
                  <span className="who">
                    <small>{n.brand.replace(/\s*\(.*\)/, '')}</small>
                    <b>{n.name.replace(/\s*\([^)]*[一-鿿][^)]*\)/, '')}</b>
                  </span>
                  <span className="what">{l.show(n)}</span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
