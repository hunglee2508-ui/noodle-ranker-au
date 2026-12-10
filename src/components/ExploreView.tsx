import { Tip } from './Tip';
import { t } from '../i18n';
import { useMemo, useState, type ReactNode } from 'react';
import type { ScoredNoodle } from '../types';
import { MOODS, moodById } from '../moods';
import { recommend, products, pickFromProduct, pickFromRanked, type Pick } from '../picks';
import CardDeck from './CardDeck';
import FlashCard, { RecipeSheet } from './FlashCard';
import ReelsFeed from './ReelsFeed';
import { useMe } from '../me';
import { play } from '../sound';

// Words in a search that map to a reels tag.
const SEARCH_TAGS: [RegExp, string][] = [
  [/kang|master kong|chinese|china|tang daren|luosifen|康师傅/i, 'chinese'],
  [/shin|nongshim|ramyun/i, 'shin'],
  [/buldak|samyang|fire/i, 'buldak'],
  [/indomie|goreng/i, 'indomie'],
  [/mama|tom ?yum|thai/i, 'mama'],
  [/nissin|cup noodle|japan/i, 'nissin'],
  [/cheese|carbonara/i, 'cheesy'],
  [/chapagetti|jjajang|black bean/i, 'jjajang'],
  [/spicy|hot/i, 'spicy'],
  [/recipe|spam|egg|hack/i, 'recipe'],
  [/korea/i, 'korean'],
];

export default function ExploreView({ scored, mood: moodId, setMood, extraTags = [], onOpenRanked, controls }: {
  scored: ScoredNoodle[]; mood: string; setMood: (id: string) => void; extraTags?: string[]; onOpenRanked: (id: string) => void; controls?: ReactNode;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Pick | null>(null);
  const me = useMe();
  // Ranked noodles open straight into the full page (scores, prices, nutrition, recipe).
  const openPick = (p: Pick) => (p.rankedId ? onOpenRanked(p.rankedId) : setOpen(p));
  const mood = moodById(moodId);

  const picks = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return recommend(scored, mood.ranked, mood.catalog);
    const hit = (s: string) => s.toLowerCase().includes(term);
    const ranked = scored.filter((n) => hit(`${n.brand} ${n.name} ${n.origin} ${n.flavour ?? ''}`))
      .sort((a, b) => (b.scores.overall ?? 0) - (a.scores.overall ?? 0)).slice(0, 10).map((n) => pickFromRanked(n));
    const seen = new Set(ranked.map((p) => p.rankedId));
    const cat = products.filter((p) => p.image && hit(`${p.brand} ${p.name} ${p.flavour ?? ''}`) && !(p.ranked_id && seen.has(p.ranked_id)))
      .slice(0, 20 - ranked.length).map(pickFromProduct);
    return [...ranked, ...cat];
  }, [q, scored, mood]);

  const reelTags = useMemo(() => {
    const term = q.trim();
    if (!term) return mood.tags;
    const tags = SEARCH_TAGS.filter(([re]) => re.test(term)).map(([, tag]) => tag);
    return tags.length ? tags : mood.tags;
  }, [q, mood]);

  return (
    <div className="explore">
      <input className="search" type="search" placeholder={t('Search: kang shi fu, buldak, cheese')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chipscroll moods" role="radiogroup" aria-label={t('Craving')}>
        {MOODS.map((m) => (
          <button key={m.id} role="radio" aria-checked={m.id === mood.id && !q} className={`mood ${m.id === mood.id && !q ? 'on' : ''}`} onClick={() => { setQ(''); setMood(m.id); }}>
            <span>{m.emoji}</span>{t(m.label)}
          </button>
        ))}
      </div>
      {controls}
      <div className="deck-caption">
        <b>{q ? t('{n} picks for “{x}”', { n: picks.length, x: q }) : t('{x} picks', { x: t(mood.label) })}</b>
        <span>{q ? t('Swipe for more') : t(mood.blurb)}</span>
      </div>
      {picks.length ? (<>
        <Tip id="deck2" icon="👆">{t('Swipe right to save a noodle (YUM), left to skip it (NAH). Tap a card for prices and the recipe. Press and hold any noodle for a quick look.')}</Tip>
        <CardDeck items={picks} keyOf={(p) => p.key} label={t('Recommendations')}
          stamps={[`${t('YUM')} 😋`, `${t('NAH')} 🙅`]}
          onSwipe={(dir, p) => {
            if (dir === 'right' && !me.isFav(p.key)) { me.toggleFav(p.key); play('pop'); } else play('tick');
          }}
          render={(p) => <FlashCard p={p} onOpen={openPick} />} />
      </>) : <p className="empty">{t('Nothing found. Try another word.')}</p>}

      <ReelsFeed tags={[...reelTags, ...extraTags]} title={t('Latest reels & posts')} />

      {open && <RecipeSheet p={open} onClose={() => setOpen(null)} onOpenRanked={onOpenRanked} />}
    </div>
  );
}
