import { useEffect, useState } from 'react';
import { StayLink } from './StayLink';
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
export function PartsRow({ parts, compact = false, center = false }: { parts: Parts['parts']; compact?: boolean; center?: boolean }) {
  return (
    <div className={`flex flex-wrap items-stretch justify-center gap-2 ${compact || center ? '' : 'md:justify-start'}`}>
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

const block = 'space-y-2 rounded-2xl border-2 border-border bg-surface p-3';

/** Kanji page sections, each its own card: building blocks, then the sound family. */
export function KanjiPartsSection({ char }: { char: string }) {
  const data = useKanjiParts(char);
  if (!data || (!data.parts.length && !data.sound)) return null;
  return (
    <>
      {data.parts.length ? (
        <section className={block} aria-label="Built from">
          <h2 className="text-center text-sm font-extrabold">Built from</h2>
          <PartsRow parts={data.parts} compact={false} center />
        </section>
      ) : null}
      {data.sound ? (
        <section className={block} aria-label="Sound family">
          <h2 className="text-center text-sm font-extrabold">Sound family</h2>
          <p className="text-center text-sm">
            <span lang="ja" className="font-bold">{data.sound.c}</span> is the sound part: <span lang="ja" className="font-bold">{char}</span> reads <span lang="ja" className="font-bold">{data.sound.reading}</span> <span className="text-muted">({romaji(data.sound.reading)})</span>.
            {data.family.length ? ' Kanji with the same part often sound alike:' : ''}
          </p>
          {data.family.length ? (
            <ul className="flex flex-wrap justify-center gap-2">
              {data.family.map((f) => {
                const body = (
                  <>
                    <span lang="ja" className="text-3xl font-bold leading-tight">{f.c}</span>
                    <span lang="ja" className={`text-sm font-bold ${f.on === data.sound!.reading ? 'text-blue-dark' : 'text-muted'}`}>{f.on}</span>
                    <span className="max-w-24 truncate text-xs font-bold text-muted">{f.m}</span>
                  </>
                );
                const cls = 'flex min-h-11 min-w-16 flex-col items-center rounded-xl border-2 border-border px-3 py-1';
                return (
                  <li key={f.c}>
                    {f.app ? <StayLink to={`/kanji/${encodeURIComponent(f.c)}`} className={`${cls} border-b-4 hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue`} plainClassName={cls}>{body}</StayLink> : <div className={cls}>{body}</div>}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </section>
      ) : null}
    </>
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
