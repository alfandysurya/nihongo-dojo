import { BackButton } from '../../ui/BackButton';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useContent } from '../../content/load';
import { romaji } from '../../domain/romaji';
import { useKanjiStudy } from '../kanji/useKanjiStudy';
import { buildSearchIndex, searchIndex, type KanaEntry, type KanjiEntry, type WordEntry } from './searchIndex';

const row = 'flex min-w-0 items-center gap-3 rounded-2xl border-2 border-border bg-surface p-3 focus-visible:outline-3 focus-visible:outline-blue hover:bg-surface-2';

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-extrabold">{title} <span className="text-sm font-bold text-muted">{count}</span></h2>
      <ul className="space-y-2">{children}</ul>
    </section>
  );
}

/** Search across kanji, words and kana. The query lives in the URL (?q=), so back navigation keeps it. */
export default function SearchPage() {
  const content = useContent();
  const study = useKanjiStudy();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';

  const index = useMemo(() => {
    if (!content) return null;
    return buildSearchIndex({
      kanji: [...content.n5.kanji, ...content.n4.kanji],
      words: [...content.n5.words, ...content.n4.words],
      kana: content.kana.kana,
      study: study ?? undefined,
    });
  }, [content, study]);

  const results = useMemo(() => (index ? searchIndex(index, q) : null), [index, q]);

  const setQuery = (value: string) => setParams(value ? { q: value } : {}, { replace: true });

  return (
    <div className="mx-auto max-w-xl space-y-5 p-4 md:max-w-3xl lg:max-w-4xl lg:py-8">
      <BackButton fallback="/" phoneOnly />
      <h1 className="text-2xl font-extrabold">Search</h1>
      <label className="block">
        <span className="sr-only">Search kanji, words and kana</span>
        <input
          type="search"
          autoFocus
          value={q}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Try yasumi, rest, 休 or たべる"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="min-h-12 w-full rounded-2xl border-2 border-border bg-surface px-4 text-lg font-bold text-text placeholder:font-semibold placeholder:text-muted focus-visible:outline-3 focus-visible:outline-blue"
        />
      </label>

      {!results ? <p className="font-bold text-muted">Loading…</p> : null}
      {results && !q.trim() ? (
        <p className="text-sm font-semibold text-muted">Type romaji (yasumi), English (rest), kana or kanji. Words and kanji from N5 and N4, plus kana.</p>
      ) : null}
      {results && q.trim() && !results.kanji.length && !results.words.length && !results.kana.length ? (
        <p className="font-bold text-muted">Nothing matches “{q.trim()}”.</p>
      ) : null}

      {results && results.kanji.length ? (
        <Section title="Kanji" count={results.kanji.length}>
          {results.kanji.map((k: KanjiEntry) => (
            <li key={k.char}>
              <Link to={`/kanji/${encodeURIComponent(k.char)}`} className={row}>
                <span lang="ja" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-surface-2 text-3xl font-bold">{k.char}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{k.keyword}</span>
                  <span className="block truncate text-sm font-semibold text-muted">
                    {[...k.on, ...k.kun].slice(0, 4).map((r) => <span key={r} className="mr-2"><span lang="ja">{r}</span> <span>({romaji(r)})</span></span>)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </Section>
      ) : null}

      {results && results.words.length ? (
        <Section title="Words" count={results.words.length}>
          {results.words.map((w: WordEntry) => (
            <li key={w.id}>
              <Link to={`/word/${encodeURIComponent(w.id)}`} className={row}>
                <span className="min-w-0 flex-1">
                  <span lang="ja" className="block truncate font-extrabold">{w.written} <span className="text-sm font-semibold text-muted">{w.reading !== w.written ? w.reading : ''}</span></span>
                  <span className="block truncate text-sm font-semibold text-muted">{romaji(w.reading)} · {w.meaning}</span>
                </span>
              </Link>
            </li>
          ))}
        </Section>
      ) : null}

      {results && results.kana.length ? (
        <Section title="Kana" count={results.kana.length}>
          {results.kana.map((k: KanaEntry) => (
            <li key={k.id}>
              <Link to="/kana" className={row}>
                <span lang="ja" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-surface-2 text-3xl font-bold">{k.char}</span>
                <span className="font-extrabold">{k.romaji}</span>
              </Link>
            </li>
          ))}
        </Section>
      ) : null}
    </div>
  );
}
