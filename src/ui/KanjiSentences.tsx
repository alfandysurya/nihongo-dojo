import { useEffect, useState, type ReactNode } from 'react';
import { toRomaji } from 'wanakana';
import { loadSentences, useContent, type ExampleSentence } from '../content/load';
import { sentenceRomaji } from './ExampleSentences';
import { SpeakButton } from './SpeakButton';

/** Furigana text with the target kanji highlighted (ruby kept). */
function Highlighted({ f, char }: { f: ExampleSentence['f']; char: string }) {
  return (
    <span lang="ja" className="text-lg leading-[2]">
      {f.map(([t, r], i) => {
        const pieces = [...t].map((c, j) => c === char
          ? <mark key={j} className="rounded bg-blue/20 px-0.5 font-extrabold text-blue-dark underline decoration-blue decoration-2 underline-offset-4">{c}</mark>
          : <span key={j}>{c}</span>);
        return r ? <ruby key={i}>{pieces}<rt className="text-[0.45em] font-normal">{r}</rt></ruby> : <span key={i}>{pieces}</span>;
      })}
    </span>
  );
}

const markCls = 'rounded bg-blue/20 px-0.5 font-extrabold text-blue-dark';
const isKana = (c: string) => /[\u3041-\u309f]/.test(c);

/** Romaji of the words around the kanji in this sentence (明日 -> "ashita", 会う -> "au"): the reading of the segment
 *  holding the kanji plus the kana that follows it, shortened until it is found in the romaji line. */
export function romajiTarget(f: ExampleSentence['f'], char: string, line: string): string | null {
  const i = f.findIndex(([t]) => t.includes(char));
  if (i < 0) return null;
  const [t, r] = f[i]!;
  const next = f[i + 1] && !f[i + 1]![1] ? [...f[i + 1]![0]].filter(isKana).join('').match(/^[\u3041-\u309f]*/)![0] : '';
  // A compound split into one ruby per kanji (一 いち + 日 にち): take the kanji right before it too.
  const prev = f[i - 1]?.[1] ?? '';
  const low = line.toLowerCase();
  for (const head of prev ? [prev, ''] : ['']) {
    const kana = head + (r ?? t) + next;
    for (let n = kana.length; n > head.length; n--) {
      const rom = toRomaji(kana.slice(0, n)).toLowerCase();
      if (rom.length >= 2 && low.includes(rom)) return rom;
    }
  }
  return null;
}

/** First whole-word match of any of the terms (longest first) in the text. */
export function englishTarget(text: string, terms: string[]): string | null {
  const low = text.toLowerCase();
  const cands = [...new Set(terms.flatMap((m) => [m, m.replace(/^(to|a|an|the) /, '')]).map((m) => m.toLowerCase().replace(/\(.*?\)/g, '').trim()).filter((m) => m.length >= 2))].sort((a, b) => b.length - a.length);
  for (const c of cands) {
    const re = new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
    const m = re.exec(low);
    if (m) return text.slice(m.index, m.index + c.length);
  }
  return null;
}

function Mark({ text, part }: { text: string; part: string | null }): ReactNode {
  if (!part) return text;
  const i = text.toLowerCase().indexOf(part.toLowerCase());
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark className={markCls}>{text.slice(i, i + part.length)}</mark>{text.slice(i + part.length)}</>;
}

/** Example sentences for a kanji, gathered from the sentences of its words (de-duplicated). */
export function KanjiSentences({ char, wordIds, max = 4, compact = false }: { char: string; wordIds: string[]; max?: number; compact?: boolean }) {
  const [list, setList] = useState<(ExampleSentence & { wordId: string })[] | undefined>(undefined);
  const content = useContent();
  const key = wordIds.join('|');
  useEffect(() => {
    let alive = true;
    loadSentences().then((all) => {
      if (!alive) return;
      const seen = new Set<string>();
      const out: (ExampleSentence & { wordId: string })[] = [];
      for (const id of key.split('|')) for (const s of all[id] ?? []) {
        const k = s.f.map(([t]) => t).join('');
        if (seen.has(k) || !k.includes(char)) continue;
        seen.add(k); out.push({ ...s, wordId: id });
      }
      // Its own words have none (語): borrow sentences of other words that use this kanji.
      if (out.length < max) for (const [wid, list] of Object.entries(all)) {
        for (const s of list) {
          const k = s.f.map(([t]) => t).join('');
          if (seen.has(k) || !k.includes(char)) continue;
          seen.add(k); out.push({ ...s, wordId: wid });
          if (out.length >= max) break;
        }
        if (out.length >= max) break;
      }
      setList(out.slice(0, max));
    }).catch(() => alive && setList([]));
    return () => { alive = false; };
  }, [char, key, max]);

  if (list === undefined) return compact ? null : <p className="text-sm text-muted">Loading…</p>;
  if (!list.length) return compact ? null : <p className="text-sm text-muted">No example sentences yet.</p>;
  return (
    <div className="space-y-2 text-left">
      {list.map((s, i) => {
        const line = s.r ?? sentenceRomaji(s.f);
        const w = content?.wordById.get(s.wordId);
        const terms = [...(w?.meanings ?? []), ...(w ? w.meaning.split(/[;,]/) : []), ...(content?.kanjiByChar.get(char)?.meanings ?? [])];
        return (
        <div key={i} className="flex items-start gap-3 rounded-xl bg-surface-2 p-3">
          <div className="min-w-0 flex-1">
            <Highlighted f={s.f} char={char} />
            <p className="text-sm font-bold text-muted"><Mark text={line} part={romajiTarget(s.f, char, line)} /></p>
            <p className="text-sm text-muted"><Mark text={s.en} part={englishTarget(s.en, terms)} /></p>
          </div>
          <SpeakButton text={s.f.map(([t, r]) => r ?? t).join('')} size="sm" />
        </div>
        );
      })}
      <p className="text-[10px] text-muted">Sentences from Tatoeba.org (CC BY 2.0 FR)</p>
    </div>
  );
}
