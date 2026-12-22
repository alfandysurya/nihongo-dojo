import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { examLast, examRomajiPref, examRuns } from '../../app/examPref';
import { useLessons } from '../../data/queries';
import { EXAM_PARTS, examPartKey, type ExamLevel } from '../../domain/exam';
import { BackButton } from '../../ui/BackButton';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { examCount, examQuestions } from './exams';

/** Two or more side-by-side choices, one picked. */
function Segments<T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: { id: T; text: string }[]; onPick: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onPick(o.id)} className={`min-h-11 flex-1 rounded-xl border-2 border-b-4 px-2 text-sm font-extrabold ${o.id === value ? 'border-blue-dark bg-blue text-white' : 'border-border bg-surface text-text'}`}>
          {o.text}
        </button>
      ))}
    </div>
  );
}

/** Start page of a level's final review: pick an exam, the difficulty and a part. */
export default function ExamHome() {
  const { level = '' } = useParams();
  const navigate = useNavigate();
  const lessons = useLessons();
  const romajiOn = examRomajiPref.use();
  const runs = examRuns.use();
  const last = examLast.use();
  // In the address, so coming back from a part of exam 2 shows exam 2.
  const [params, setParams] = useSearchParams();
  if (level !== 'n5') return <div className="mx-auto max-w-xl p-4"><BackButton fallback="/learn" /><p className="mt-4 font-bold">This review is not ready yet.</p></div>;
  const lv: ExamLevel = level;
  const asked = Number(params.get('exam'));
  const exam = asked >= 1 && asked <= examCount(lv) && Number.isInteger(asked) ? asked : 1;

  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 lg:py-8">
      <BackButton fallback="/learn?track=n5" />
      <div>
        <h1 className="text-2xl font-extrabold">N5 final review</h1>
        <p className="text-sm text-muted">Practice exams with the real N5's question types, counts and timing.</p>
      </div>
      <Segments label="Exam" value={exam} onPick={(n) => setParams({ exam: String(n) }, { replace: true })} options={Array.from({ length: examCount(lv) }, (_, i) => ({ id: i + 1, text: `Exam ${i + 1}` }))} />
      <Card>
        <h2 className="mb-2 font-extrabold">Difficulty</h2>
        <Segments label="Difficulty" value={romajiOn ? 'romaji' : 'real'} onPick={(v) => examRomajiPref.set(v === 'romaji')} options={[{ id: 'real', text: 'Real exam' }, { id: 'romaji', text: 'With romaji' }]} />
        <p className="mt-2 text-sm text-muted">{romajiOn ? 'Romaji shows under the Japanese, except where it is the answer.' : 'No romaji, like the real test. It comes back with the answers.'}</p>
      </Card>
      {EXAM_PARTS[lv].map((p) => {
        const key = examPartKey(lv, exam, p.id);
        const ready = !!examQuestions(lv, exam, p.id);
        const best = lessons?.get(key);
        const to = `/exam/${lv}/${exam}/${p.id}`;
        return (
          <Card key={p.id} className={ready ? '' : 'bg-surface-2'}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-extrabold">{p.title}</h2>
              {!ready ? <span className="rounded-full bg-border px-2.5 py-1 text-xs font-extrabold text-muted">Coming later</span>
                : best ? <span className="rounded-full bg-success-bg px-2.5 py-1 text-xs font-extrabold text-primary-text">Best {Math.round(best.accuracy * p.questions)} of {p.questions}</span> : null}
            </div>
            <p className="text-sm text-muted">{p.questions} questions, {p.minutes} minutes</p>
            {ready ? (
              <div className="mt-3 flex flex-col gap-2">
                <Button block onClick={() => navigate(to)}>{runs[key] ? 'Continue' : best ? 'Try again' : 'Start'}</Button>
                {last[key] && !runs[key] ? <Link to={`${to}?result`} className="py-1 text-center text-sm font-extrabold text-blue-dark">See your last answers</Link> : null}
              </div>
            ) : null}
          </Card>
        );
      })}
      <a href="https://www.jlpt.jp/e/samples/sampleindex.html" target="_blank" rel="noreferrer" className="block rounded-2xl border-2 border-border p-4 hover:bg-surface-2">
        <span className="block font-extrabold">Then try the official questions ↗</span>
        <span className="block text-sm text-muted">Free workbooks on the JLPT site, made by the test's organizers.</span>
      </a>
    </div>
  );
}
