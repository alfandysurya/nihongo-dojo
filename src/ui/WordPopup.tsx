import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { loadGlossary, useContent } from '../content/load';
import type { GrammarPattern, TapWord } from '../content/types';
import { PARTICLES } from '../domain/particles';
import { romaji as toRomaji } from '../domain/romaji';
import { Button } from './Button';
import { Modal } from './Modal';
import { SpeakButton } from './SpeakButton';
import { useStayHere } from './StayLink';

const row = 'flex items-center gap-3 rounded-xl border-2 border-border px-3 py-2 text-left text-text';

/** A row that opens a page, or plain text inside a lesson or review (leaving would lose your place). */
function Row({ to, onOpen, children }: { to: string; onOpen: () => void; children: ReactNode }) {
  if (useStayHere()) return <div className={row}>{children}</div>;
  return (
    <Link to={to} onClick={onOpen} className={`${row} border-b-4 hover:bg-surface-2 focus-visible:outline-3 focus-visible:outline-blue active:translate-y-[2px] active:border-b-2`}>
      <span className="min-w-0 flex-1">{children}</span>
      <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted"><path d="m9 6 6 6-6 6" /></svg>
    </Link>
  );
}

/** How a pattern is built, on one line: verb (ます form) + たいです. */
const build = (p: GrammarPattern) => {
  const first = p.parts.indexOf('or');
  return (first < 0 ? p.parts : p.parts.slice(0, first)).map((x) => (x === 'or' ? '' : 'slot' in x ? x.slot : `${x.f.map(([t]) => t).join('')} (${x.r})`)).join(' + ');
};

/** What a tapped word means: its dictionary form, or what the particle does, and the grammar behind it.
 *  said: the word as it stands in the sentence, with its romaji. */
export function WordPopup({ word: [, , id, ...patterns], said, onClose }: { word: TapWord; said: { ja: string; r: string }; onClose: () => void }) {
  const content = useContent();
  const [glossary, setGlossary] = useState<Record<string, [string, string, string]> | null>(null);
  const particle = id.startsWith('p:') ? PARTICLES[id.slice(2)] : undefined;
  const course = content?.wordById.get(id);
  const outside = !particle && !course;
  useEffect(() => {
    if (!outside) return;
    let alive = true;
    loadGlossary().then((g) => alive && setGlossary(g)).catch(() => alive && setGlossary({}));
    return () => { alive = false; };
  }, [outside]);
  const close = useCallback(() => onClose(), [onClose]);

  const gloss = glossary?.[id];
  const [written, reading, meaning] = particle ? [said.ja, said.ja, particle]
    : course ? [course.written, course.reading, course.meaning]
      : gloss ?? [said.ja, '', glossary ? 'No meaning found for this word.' : 'Loading…'];
  const ro = particle ? said.r : toRomaji(reading);
  const grammar = patterns.flatMap((p) => content?.grammarById.get(`grammar:${p}`) ?? []);

  return createPortal(
    <Modal open title={written} onClose={close} actions={<Button block variant="outline" onClick={close}>Close</Button>}>
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p>{reading && reading !== written ? <><span lang="ja">{reading}</span> · </> : null}{ro}</p>
            <p className="text-base font-extrabold text-text">{meaning}</p>
          </div>
          {particle ? null : <SpeakButton text={reading} size="sm" />}
        </div>
        {!particle && said.ja !== written && said.ja !== reading ? <p>In this sentence: <span lang="ja" className="font-extrabold text-text">{said.ja}</span>{said.r ? ` (${said.r})` : ''}</p> : null}
        {grammar.map((p) => (
          <Row key={p.id} to={`/${p.id.replaceAll(':', '/')}`} onOpen={close}>
            <span className="block text-xs font-extrabold uppercase tracking-wide text-muted">Grammar</span>
            <span className="block font-extrabold">{p.meaning}</span>
            <span lang="ja" className="block text-sm text-muted">{build(p)}</span>
          </Row>
        ))}
        {course ? <CardLink id={course.id} onOpen={close} /> : null}
      </div>
    </Modal>,
    document.body,
  );
}

/** Nothing to show inside a lesson (the card can't be opened from there) or on the card itself. */
function CardLink({ id, onOpen }: { id: string; onOpen: () => void }) {
  const stay = useStayHere(), to = `/word/${encodeURIComponent(id)}`;
  const here = useLocation().pathname;
  return stay || here === to || here === `/word/${id}` ? null : <Row to={to} onOpen={onOpen}><span className="font-extrabold">Open the word card</span></Row>;
}
