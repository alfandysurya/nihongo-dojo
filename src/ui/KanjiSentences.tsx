import { useEffect, useState } from 'react';
import { toRomaji } from 'wanakana';
import { loadSentences, useContent, type ExampleSentence } from '../content/load';
import { sentenceRomaji } from './ExampleSentences';
import { SpeakButton } from './SpeakButton';
import { ColoredRuby, ColoredText, sentenceSpans, type Span } from './SentenceColors';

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

/** Word colours for one sentence. The word holding the kanji is the main highlight; when the build found no match
 *  for it, fall back to finding its romaji and English here. */
function spansFor(s: ExampleSentence, char: string, line: string, terms: string[]): { ja: Span[]; r: Span[]; en: Span[] } {
  const at = s.f.map(([t]) => t).join('').indexOf(char);
  const sp = sentenceSpans(s, at);
  if (!sp.ja.some(([, , c]) => c === 'main')) {
    const find = (text: string, part: string | null): Span[] => {
      const i = part ? text.toLowerCase().indexOf(part.toLowerCase()) : -1;
      return i < 0 ? [] : [[i, i + part!.length, 'main']];
    };
    const r = find(line, romajiTarget(s.f, char, line)), en = find(s.en, englishTarget(s.en, terms));
    const free = (list: Span[], extra: Span[]) => [...list.filter(([a, b]) => !extra.some(([x, y]) => a < y && b > x)), ...extra];
    return { ja: sp.ja, r: free(sp.r, r), en: free(sp.en, en) };
  }
  return sp;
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
        const sp = spansFor(s, char, line, terms);
        return (
        <div key={i} className="flex items-start gap-3 rounded-xl bg-surface-2 p-3">
          <div className="min-w-0 flex-1">
            <ColoredRuby f={s.f} spans={sp.ja} strong={(c) => c === char} />
            <p className="text-sm font-bold text-muted"><ColoredText text={line} spans={sp.r} /></p>
            <p className="text-sm text-muted"><ColoredText text={s.en} spans={sp.en} /></p>
          </div>
          <SpeakButton text={s.f.map(([t, r]) => r ?? t).join('')} size="sm" />
        </div>
        );
      })}
      <p className="text-[10px] text-muted">Sentences from Tatoeba.org (CC BY 2.0 FR)</p>
    </div>
  );
}
