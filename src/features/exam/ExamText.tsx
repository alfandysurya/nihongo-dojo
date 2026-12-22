import { Fragment } from 'react';
import { parseStem, STAR, type ExamPassage, type ExamQuestion, type PassageLine } from '../../domain/exam';

const MARK = 'underline decoration-blue decoration-[3px] underline-offset-8';

/** Numbered gaps of a text. The one being asked is blue; `fill` puts the answer in it. */
function Gaps({ text, gap, fill }: { text: string; gap?: number; fill?: string }) {
  return <>{text.split(/［(\d+)］/).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    const mine = Number(part) === gap;
    if (mine && fill !== undefined) return <span key={i} className={MARK}>{fill}</span>;
    return <span key={i} aria-label={`gap ${part}`} className={`mx-0.5 inline-block min-w-9 rounded-md border-2 px-1.5 text-center text-sm font-extrabold leading-6 ${mine ? 'border-blue bg-blue text-white' : 'border-border text-muted'}`}>{part}</span>;
  })}</>;
}

/** The sentence with its underlined word, gap or ★ row. `answered` fills everything in and shows readings. */
export function StemText({ q, answered = false }: { q: ExamQuestion; answered?: boolean }) {
  const right = q.options[q.answer]!;
  if (q.type === 'order') {
    const [before, after] = q.ja.split('◇');
    return (
      <span lang="ja" className="break-keep">
        {before}
        {q.order!.map((piece, i) => (answered
          ? <Fragment key={i}><span className={i === STAR ? MARK : ''}>{piece}</span> </Fragment>
          : <span key={i} aria-label={i === STAR ? 'star gap' : 'gap'} className="mx-1 inline-block w-11 border-b-[3px] border-blue text-center leading-tight">{i === STAR ? '★' : '\u00a0'}</span>))}
        {after}
      </span>
    );
  }
  if (q.type === 'text') return <span lang="ja" className="break-keep"><Gaps text={q.ja} gap={q.gap} fill={answered ? right : undefined} /></span>;
  const { before, target, after } = parseStem(q.ja);
  return (
    <span lang="ja" className="break-keep">
      {before}
      {target === 'gap' ? (answered ? <span className={MARK}>{right}</span> : <span aria-label="gap" className="mx-1 inline-block w-16 border-b-[3px] border-blue align-baseline" />)
        : target ? <span className={MARK}>{answered ? `${target.written}（${target.reading}）` : q.type === 'kanji' ? target.written : target.reading}</span> : null}
      {after}
    </span>
  );
}

function Line({ line, gap, withRomaji, withEnglish }: { line: PassageLine; gap?: number; withRomaji?: boolean; withEnglish?: boolean }) {
  return (
    <>
      <span lang="ja" className="break-keep"><Gaps text={line.ja} gap={gap} /></span>
      {withRomaji ? <span className="block text-sm font-semibold leading-snug text-muted">{line.r.replace(/［(\d+)］/g, '($1)')}</span> : null}
      {withEnglish ? <span className="block text-sm font-semibold leading-snug">{line.en}</span> : null}
    </>
  );
}

/** A text, note or notice to read. Lines with a value are laid out in two columns. */
export function PassageText({ passage, ...show }: { passage: ExamPassage; gap?: number; withRomaji?: boolean; withEnglish?: boolean }) {
  return (
    <div className="space-y-2 rounded-2xl border-2 border-border bg-surface-2 p-4 text-[17px] font-semibold leading-8">
      {passage.title ? <p className="text-center font-extrabold"><Line line={passage.title} {...show} /></p> : null}
      {passage.lines.map((l, i) => (l.value ? (
        <div key={i} className="grid grid-cols-[1fr_auto] gap-3 border-t-2 border-border pt-2 leading-7">
          <p><Line line={l} {...show} /></p>
          <p lang="ja" className="whitespace-nowrap">{l.value.split('、').map((v) => <span key={v} className="block">{v}</span>)}</p>
        </div>
      ) : <p key={i}><Line line={l} {...show} /></p>))}
    </div>
  );
}
