import { useState } from 'react';
import { saveOverride } from '../../data/repo';
import type { OverrideRow } from '../../domain/model';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';

const split = (s: string) => s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean);

/** Note, example and (optionally) meaning/reading edits for a built-in item, stored as an override. */
export function ItemEditor({ itemId, baseMeanings, baseReading, override }: {
  itemId: string;
  baseMeanings: string[];
  baseReading?: string;
  override: OverrideRow | null;
}) {
  const [open, setOpen] = useState(false);
  const [meanings, setMeanings] = useState((override?.meanings ?? baseMeanings).join('; '));
  const [reading, setReading] = useState(override?.reading ?? baseReading ?? '');
  const [note, setNote] = useState(override?.note ?? '');
  const [example, setExample] = useState(override?.example ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const ms = split(meanings);
      await saveOverride({
        itemId,
        meanings: ms.length && ms.join('; ') !== baseMeanings.join('; ') ? ms : undefined,
        reading: baseReading !== undefined && reading.trim() && reading.trim() !== baseReading ? reading.trim() : undefined,
        note: note.trim(),
        example: example.trim(),
      });
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const field = 'w-full rounded-xl border-2 border-border bg-surface p-2';
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-extrabold">My note</h2>
        {!open && <button className="text-sm font-bold text-blue" onClick={() => setOpen(true)}>Edit</button>}
      </div>
      {!open ? (
        <div className="mt-1 space-y-1 text-sm">
          <p className={override?.note ? '' : 'text-muted'}>{override?.note || 'No note yet.'}</p>
          {override?.example && <p lang="ja">{override.example}</p>}
          {(override?.meanings || override?.reading) && <p className="text-muted">Edited meaning or reading is used in your reviews.</p>}
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <label className="block text-sm font-bold">Meanings (separate with ;)
            <textarea className={field} rows={2} value={meanings} onChange={(e) => setMeanings(e.target.value)} />
          </label>
          {baseReading !== undefined && (
            <label className="block text-sm font-bold">Reading
              <input lang="ja" className={field} value={reading} onChange={(e) => setReading(e.target.value)} />
            </label>
          )}
          <label className="block text-sm font-bold">Note or mnemonic
            <textarea className={field} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <label className="block text-sm font-bold">Example sentence
            <textarea lang="ja" className={field} rows={2} value={example} onChange={(e) => setExample(e.target.value)} />
          </label>
          <div className="flex gap-2">
            <Button disabled={saving} onClick={save}>Save</Button>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
