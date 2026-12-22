import { BackButton } from '../../ui/BackButton';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Kanji } from '../../content/types';
import { useContent } from '../../content/load';
import { useCardMap } from '../../data/queries';
import { kanjiMastery } from '../../domain/mastery';
import { writingPref } from '../../app/writingPref';
import { STAGE_NAMES, stageColor, stageText } from '../../ui/StageChip';
import { useKanjiStudy } from './useKanjiStudy';

type View = 'level' | 'element';
type Study = NonNullable<ReturnType<typeof useKanjiStudy>>;

interface Section { key: string; title: string; count: string; kanji: Kanji[] }

/** Kanji grouped by element: each kanji sits once, under the top-level part it shares with the most other kanji.
 *  Elements with fewer than 3 kanji fold into "Other", so the page stays short. */
function bySharedPart(kanji: Kanji[], study: Study): Section[] {
  const partsOf = new Map<string, string[]>();
  const meaningOf = new Map<string, string>();
  const freq = new Map<string, number>();
  for (const k of kanji) {
    const parts: string[] = [];
    for (const c of study[k.char]?.tree.c ?? []) {
      if (!c.e || parts.includes(c.e)) continue;
      parts.push(c.e);
      if (!meaningOf.has(c.e) && c.m) meaningOf.set(c.e, c.m);
    }
    partsOf.set(k.id, parts);
    for (const p of parts) freq.set(p, (freq.get(p) ?? 0) + 1);
  }
  const groups = new Map<string, Kanji[]>();
  for (const k of kanji) {
    const parts = (partsOf.get(k.id) ?? []).filter((p) => (freq.get(p) ?? 0) >= 3);
    const main = parts.sort((a, b) => (freq.get(b) ?? 0) - (freq.get(a) ?? 0))[0] ?? 'other';
    groups.set(main, [...(groups.get(main) ?? []), k]);
  }
  const other = groups.get('other') ?? [];
  groups.delete('other');
  // A main element that ended up with fewer than 3 kanji goes to Other too.
  for (const [p, ks] of groups) if (ks.length < 3) { other.push(...ks); groups.delete(p); }
  const sections: Section[] = [...groups].sort((a, b) => b[1].length - a[1].length).map(([p, ks]) => ({
    key: `part-${p}`,
    title: `${p} ${meaningOf.get(p) ?? ''}`.trim(),
    count: `${ks.length}`,
    kanji: ks,
  }));
  if (other.length) sections.push({ key: 'other', title: 'Other', count: `${other.length}`, kanji: other });
  return sections;
}

export default function KanjiChart() {
  const content = useContent();
  const cards = useCardMap();
  const study = useKanjiStudy();
  const [view, setView] = useState<View>('level');

  const writing = writingPref.use();
  // A tile's colour is the average of the kanji's meaning, reading and writing stages (missing card = New). Writing is left
  // out when writing questions are off or the kanji has no stroke data. "Learned" still means meaning and reading are both started.
  const stageOf = useMemo(() => {
    const get = (id: string) => cards?.get(id);
    return (k: Kanji) => kanjiMastery(get, k.id, writing && !!study?.[k.char]?.strokes?.length);
  }, [cards, writing, study]);
  const learnedOf = useMemo(() => (k: Kanji) => Math.min(cards?.get(`${k.id}#meaning`)?.stage ?? 0, cards?.get(`${k.id}#reading`)?.stage ?? 0) >= 1, [cards]);

  if (!content || !cards || !study) return <p className="p-4 font-bold text-muted">Loading…</p>;

  const levels: { key: string; title: string; kanji: Kanji[] }[] = [
    { key: 'n5', title: 'N5', kanji: content.n5.kanji },
    { key: 'n4', title: 'N4', kanji: content.n4.kanji },
  ];
  const keywordOf = (k: Kanji) => study[k.char]?.kw ?? k.primaryMeaning;
  const sections: Section[] = view === 'level'
    ? levels.map((l) => ({ key: l.key, title: l.title, count: `${l.kanji.filter(learnedOf).length} / ${l.kanji.length} learned`, kanji: l.kanji }))
    : bySharedPart(levels.flatMap((l) => l.kanji), study);

  return (
    <div className="mx-auto max-w-xl space-y-5 p-4 md:max-w-3xl lg:max-w-5xl lg:py-8">
      <BackButton fallback="/learn" phoneOnly />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Kanji</h1>
        <Link to="/search" aria-label="Search kanji, words and kana" className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-extrabold text-blue focus-visible:outline-3 focus-visible:outline-blue hover:bg-surface-2">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
          Search
        </Link>
      </div>

      <div role="tablist" aria-label="Group by" className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-1">
        {([['level', 'By level'], ['element', 'By element']] as const).map(([v, label]) => (
          <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`min-h-11 rounded-xl text-base font-extrabold focus-visible:outline-3 focus-visible:outline-blue ${view === v ? 'border-2 border-b-4 border-border bg-surface' : 'text-muted'}`}>
            {label}
          </button>
        ))}
      </div>

      <ul className="flex flex-wrap items-center gap-2 text-xs font-bold text-muted" aria-label="Legend">
        {STAGE_NAMES.map((n, i) => (
          <li key={n} className="flex items-center gap-1"><span aria-hidden className="inline-block h-3 w-3 rounded" style={{ background: stageColor(i) }} />{i === 4 ? `★ ${n}` : n}</li>
        ))}
      </ul>

      {sections.map((s) => (
        <section key={s.key} className="space-y-2">
          <h2 className="flex flex-wrap items-baseline gap-x-2 text-lg font-extrabold">
            <span lang="ja">{s.title}</span>
            <span className="text-sm font-bold text-muted">{view === 'level' ? s.count : `· ${s.count}`}</span>
          </h2>
          <div className="grid grid-cols-5 gap-2 md:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] md:gap-3">
            {s.kanji.map((k) => {
              const stage = stageOf(k);
              const keyword = keywordOf(k);
              return (
                <Link
                  key={`${s.key}-${k.id}`}
                  to={`/kanji/${encodeURIComponent(k.char)}`}
                  aria-label={`${k.char}, ${keyword}, ${STAGE_NAMES[stage]}`}
                  style={{ background: stageColor(stage), color: stageText(stage) }}
                  className={`flex aspect-square min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-black/10 px-1 relative focus-visible:outline-3 focus-visible:outline-blue `}
                >
                  {stage === 4 ? <span aria-hidden className="absolute right-1 top-0.5 text-[10px] text-warning">★</span> : null}
                  <span lang="ja" className="text-2xl font-bold leading-none md:text-3xl lg:text-4xl">{k.char}</span>
                  <span className="mt-0.5 w-full truncate text-center text-[10px] font-bold opacity-70 lg:text-xs">{keyword}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
