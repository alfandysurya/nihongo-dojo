import { useParams } from 'react-router-dom';
import { useContent } from '../../content/load';
import { BackButton } from '../../ui/BackButton';
import { PatternCard } from '../../ui/PatternCard';

/** One grammar pattern to read, opened from a word in an example sentence. Reading it changes no progress. */
export default function GrammarDetail() {
  const { level = '', slug = '' } = useParams();
  const content = useContent();
  if (!content) return <div className="p-4 text-muted">Loading…</div>;
  const p = content.grammarById.get(`grammar:${level}:${slug}`);
  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 lg:py-8">
      <BackButton fallback="/learn" />
      {p ? <PatternCard key={p.id} pattern={p} /> : <p>Grammar not found.</p>}
    </div>
  );
}
