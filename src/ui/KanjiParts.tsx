import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadKanjiParts, type KanjiParts as Parts } from '../content/load';
import { romaji } from '../domain/romaji';

export function useKanjiParts(char: string): Parts | null | undefined {
  const [parts, setParts] = useState<Parts | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadKanjiParts().then((all) => alive && setParts(all[char] ?? null)).catch(() => alive && setParts(null));
    return () => { alive = false; };
  }, [char]);
  return parts;
}

const roleLabel = { meaning: 'meaning part', sound: 'sound part' } as const;

/** "Built from" chips: 晴 = 日 sun (meaning part) + 青 blue (sound part). */
export function PartsRow({ parts, compact = false }: { parts: Parts['parts']; compact?: boolean }) {
  return (
    <div className={`flex flex-wrap items-stretch justify-center gap-2 ${compact ? '' : 'md:justify-start'}`}>
      {parts.map((p, i) => (
        <div key={p.c} className="flex items-center gap-2">
          {i > 0 ? <span aria-hidden className="text-xl font-extrabold text-muted">+</span> : null}
          <div className={`flex min-w-16 flex-col items-center rounded-xl border-2 px-2 py-1 ${p.role === 'sound' ? 'border-blue bg-blue/10' : p.role === 'meaning' ? 'border-primary bg-success-bg' : 'border-border bg-surface'}`}>
            <span lang="ja" className={`${compact ? 'text-2xl' : 'text-3xl'} font-bold leading-tight`}>{p.c}</span>
            {p.m ? <span className="text-xs font-bold">{p.m}</span> : null}
            {p.role && !compact ? <span className="text-[10px] font-extrabold uppercase tracking-wide text-muted">{roleLabel[p.role]}</span> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Kanji page section: building blocks, then the sound family. */
export function KanjiPartsSection({ char }: { char: string }) {
  const data = useKanjiParts(char);
  if (!data || (!data.parts.length && !data.sound)) return null;
  return (
    <div className="space-y-4">
      {data.parts.length ? (
        <div>
          <h2 className="mb-1 text-base font-extrabold">Built from</h2>
          <p className="mb-2 text-sm text-muted">Remember <span lang="ja">{char}</span> as these parts together. Make a little story out of their meanings.</p>
          <PartsRow parts={data.parts} />
        </div>
      ) : null}
      {data.sound ? (
        <div>
          <h2 className="mb-1 text-base font-extrabold">Sound family</h2>
          <p className="mb-2 text-sm">
            <span lang="ja" className="font-bold">{data.sound.c}</span> is the sound part: <span lang="ja" className="font-bold">{char}</span> reads <span lang="ja" className="font-bold">{data.sound.reading}</span> <span className="text-muted">({romaji(data.sound.reading)})</span>.
            {data.family.length ? ' Kanji with the same part often sound alike:' : ''}
          </p>
          {data.family.length ? (
            <ul className="flex flex-wrap gap-2">
              {data.family.map((f) => {
                const body = (
                  <>
                    <span lang="ja" className="text-2xl font-bold leading-tight">{f.c}</span>
                    <span lang="ja" className={`text-sm font-bold ${f.on === data.sound!.reading ? 'text-blue-dark' : 'text-muted'}`}>{f.on}</span>
                    <span className="max-w-24 truncate text-xs text-muted">{f.m}</span>
                  </>
                );
                const cls = 'flex min-w-16 flex-col items-center rounded-xl border-2 border-border px-2 py-1';
                return (
                  <li key={f.c}>
                    {f.app ? <Link to={`/kanji/${encodeURIComponent(f.c)}`} className={`${cls} border-b-4 hover:bg-surface-2`}>{body}</Link> : <div className={cls}>{body}</div>}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Compact version for the new-kanji card in lessons. */
export function KanjiPartsHint({ char }: { char: string }) {
  const data = useKanjiParts(char);
  if (!data || !data.parts.length) return null;
  return (
    <div className="w-full space-y-1">
      <PartsRow parts={data.parts} compact />
      {data.sound ? <p className="text-xs font-semibold text-muted">Sound part <span lang="ja">{data.sound.c}</span> gives <span lang="ja">{data.sound.reading}</span></p> : null}
    </div>
  );
}
