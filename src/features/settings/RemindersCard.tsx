import { useEffect, useState } from 'react';
import { DEFAULT_REMINDERS, disableReminders, enableReminders, loadReminders, pushSupport, type ReminderPrefs } from '../../data/reminders';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const label = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const select = 'w-full min-w-0 rounded-xl border-2 border-border bg-surface px-3 py-2 text-base';

function HourPicker({ id, text, value, onChange }: { id: string; text: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <label htmlFor={id} className="block text-sm font-bold">
      {text}
      <select id={id} className={select} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}>
        <option value="">Off</option>
        {HOURS.map((h) => <option key={h} value={h}>{label(h)}</option>)}
      </select>
    </label>
  );
}

export function RemindersCard() {
  const support = pushSupport();
  const [saved, setSaved] = useState<ReminderPrefs | null | undefined>(undefined);
  const [prefs, setPrefs] = useState<ReminderPrefs>(DEFAULT_REMINDERS);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (support !== 'ok') return;
    let alive = true;
    loadReminders().then((p) => { if (!alive) return; setSaved(p); if (p) setPrefs(p); }).catch(() => alive && setSaved(null));
    return () => { alive = false; };
  }, [support]);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text: ok }); } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Something went wrong.' }); } finally { setBusy(false); }
  };

  return (
    <Card>
      <h2 className="mb-2 text-lg font-extrabold">Reminders</h2>
      {support === 'not-configured' ? (
        <p className="text-sm text-muted">Reminders are not set up in this build.</p>
      ) : support === 'needs-install' ? (
        <div className="space-y-2 text-sm">
          <p>On iPhone, reminders only work from the Home Screen app.</p>
          <ol className="list-decimal space-y-1 pl-5 text-muted">
            <li>Tap the Share button in Safari.</li>
            <li>Choose <b>Add to Home Screen</b>.</li>
            <li>Open Nihongo Dojo from your Home Screen, sign in, and come back here.</li>
          </ol>
        </div>
      ) : support === 'unsupported' ? (
        <p className="text-sm text-muted">This browser can't show notifications.</p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">One nudge a day for your word of the day, and one when reviews are due, so lessons come back right before you'd forget them. No reminder when there's nothing to do.</p>
          <div className="grid grid-cols-2 gap-2">
            <HourPicker id="rem-vocab" text="Word of the day" value={prefs.vocabHour} onChange={(v) => setPrefs({ ...prefs, vocabHour: v })} />
            <HourPicker id="rem-review" text="Reviews" value={prefs.reviewHour} onChange={(v) => setPrefs({ ...prefs, reviewHour: v })} />
          </div>
          {saved ? (
            <div className="grid grid-cols-2 gap-2">
              <Button disabled={busy} onClick={() => run(async () => { await enableReminders(prefs); setSaved(prefs); }, 'Saved.')}>Save</Button>
              <Button variant="outline" disabled={busy} onClick={() => run(async () => { await disableReminders(); setSaved(null); }, 'Reminders are off on this device.')}>Turn off</Button>
            </div>
          ) : (
            <Button block disabled={busy || saved === undefined} onClick={() => run(async () => { await enableReminders(prefs); setSaved(prefs); }, 'Reminders are on for this device.')}>Turn on reminders</Button>
          )}
        </div>
      )}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-2 text-sm font-bold ${msg.ok ? 'text-primary-text' : 'text-danger'}`}>{msg.text}</p>}
    </Card>
  );
}
