import { BackButton } from '../../ui/BackButton';
import { Link } from 'react-router-dom';
import { namePref } from '../../app/profile';
import { Avatar, AvatarPicker } from '../../ui/Avatar';
import { useRef, useState } from 'react';
import { googleEnabled, signInWithGoogle, signOut, sendEmailCode, syncConfigured, useSession, verifyEmailCode } from '../../data/auth';
import { exportBackup, readBackup, resetProgress } from '../../data/backup';
import { useSettings } from '../../data/queries';
import { SRS } from '../../domain/srs.config';
import { saveSettings } from '../../data/repo';
import { syncNow, useSyncStatus } from '../../data/sync';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Modal } from '../../ui/Modal';
import { downloadBlob } from '../bank/download';
import { hasAudioSession, play, setPlayOnSilent, setSoundOn, soundStatus, usePlayOnSilent, useSoundOn } from '../../ui/sound';
import { speak } from '../../ui/speak';
import { writeTriesPref, writingPref } from '../../app/writingPref';
import { WRITE_TRIES_CHOICES } from '../../domain/strokeMatch';
import { hideEnglishPref } from '../../app/hideEnglishPref';
import { furiganaPref, type FuriganaPref } from '../../app/furiganaPref';
import { setThemePref, useTheme, type ThemePref } from '../../app/theme';
import { checkForUpdate, hardReload, type UpdateResult } from '../../app/update';

const APP_VERSION = __APP_VERSION__;
const GOALS = [10, 20, 30, 50] as const;
const STATUS_LABEL = { off: 'Sync is off', synced: 'Synced', syncing: 'Syncing…', offline: 'Offline (changes saved on this device)', signin: 'Sign in again' } as const;

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mb-2 text-lg font-extrabold">{children}</h2>;
const input = 'w-full min-w-0 rounded-xl border-2 border-border bg-surface px-3 py-2 text-base';

const UPDATE_MSG: Record<UpdateResult, string> = {
  updating: 'New version found. Updating, the app will reload in a moment…',
  latest: "You're on the newest version.",
  offline: "You're offline. Connect to the internet and try again.",
};

function AppUpdate() {
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState('');
  const check = async () => {
    setChecking(true); setMsg('');
    try { setMsg(UPDATE_MSG[await checkForUpdate()]); } catch { setMsg("Couldn't check right now. Try again in a minute."); } finally { setChecking(false); }
  };
  return (
    <Card>
      <H>App version</H>
      <p className="mb-2 text-sm text-muted">Version {APP_VERSION} · build {__BUILD_ID__}</p>
      <Button variant="outline" disabled={checking} onClick={check}>{checking ? 'Checking…' : 'Check for update'}</Button>
      {msg && <p role="status" className="mt-2 text-sm font-bold">{msg}</p>}
      <button type="button" onClick={() => void hardReload()} className="mt-2 block text-sm font-extrabold text-blue">Still on an old version? Force reload</button>
    </Card>
  );
}

function Account() {
  const session = useSession();
  const { status, lastSyncedAt } = useSyncStatus();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(e instanceof Error ? e.message : 'Something went wrong.'); } finally { setBusy(false); }
  };

  if (!syncConfigured) return <Card><H>Account and sync</H><p className="text-sm text-muted">Sync is not set up in this build. Your progress is saved on this device only. Use backups below to keep a copy.</p></Card>;

  return (
    <Card>
      <H>Account and sync</H>
      {session?.email ? (
        <div className="space-y-2">
          <p>Signed in as <b>{session.email}</b></p>
          <p className="text-sm" role="status">{STATUS_LABEL[status]}{lastSyncedAt ? ` · last synced ${new Date(lastSyncedAt).toLocaleString()}` : ''}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button disabled={busy || status === 'syncing'} onClick={() => run(syncNow)}>Sync now</Button>
            <Button variant="outline" disabled={busy} onClick={() => run(signOut)}>Sign out</Button>
          </div>
        </div>
      ) : step === 'email' ? (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await sendEmailCode(email.trim()); setStep('code'); }); }}>
          <label className="block text-sm font-bold">Email
            <input className={input} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <Button type="submit" block disabled={busy || !email.trim()}>Email me a sign-in link</Button>
          {googleEnabled ? <Button type="button" variant="outline" block disabled={busy} onClick={() => run(signInWithGoogle)}>Continue with Google</Button> : null}
        </form>
      ) : (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run(() => verifyEmailCode(email.trim(), code.trim())); }}>
          <p className="text-sm text-muted">We sent a 6-digit code to {email}.</p>
          <label className="block text-sm font-bold">Code
            <input className={`${input} text-center text-2xl tracking-widest`} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </label>
          <Button type="submit" block disabled={busy || code.length !== 6}>Sign in</Button>
          <Button type="button" variant="ghost" block onClick={() => { setStep('email'); setCode(''); setErr(''); }}>Use a different email</Button>
        </form>
      )}
      {err && <p role="alert" className="mt-2 text-sm font-bold text-danger">{err}</p>}
    </Card>
  );
}

const THEMES: { id: ThemePref; label: string }[] = [{ id: 'system', label: 'Auto' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }];

const FURIGANA: { id: FuriganaPref; label: string }[] = [{ id: 'always', label: 'Always' }, { id: 'quiz', label: 'Hide in quizzes' }, { id: 'never', label: 'Never' }];

function Appearance() {
  const furigana = furiganaPref.use();
  const { pref } = useTheme();
  const sound = useSoundOn();
  const onSilent = usePlayOnSilent();
  const [soundInfo, setSoundInfo] = useState('');
  const name = namePref.use();
  const [picking, setPicking] = useState(false);
  return (
    <Card>
      <H>You, appearance and sound</H>
      <label className="mb-4 block">
        <span className="mb-1 block text-sm font-bold">Your name</span>
        <input type="text" value={name} maxLength={40} autoComplete="given-name" placeholder="For the greeting on Home"
          onChange={(e) => namePref.set(e.target.value)}
          className="w-full min-w-0 rounded-xl border-2 border-border bg-surface px-3 py-2.5 font-bold outline-none focus:border-blue" />
      </label>
      <button type="button" aria-expanded={picking} onClick={() => setPicking((v) => !v)} className="flex min-h-11 w-full items-center gap-3 rounded-xl text-left focus-visible:outline-3 focus-visible:outline-blue">
        <Avatar size={44} /><span className="flex-1 text-sm font-bold">Avatar</span><span className="text-sm font-extrabold text-blue-dark">{picking ? 'Close' : 'Change'}</span>
      </button>
      {picking ? <div className="mt-3"><AvatarPicker onPicked={() => setPicking(false)} /></div> : null}
      <div className="mb-1 mt-4 text-sm font-bold" id="theme-label">Theme</div>
      <div role="radiogroup" aria-labelledby="theme-label" className="grid grid-cols-3 gap-2">
        {THEMES.map((t) => (
          <button key={t.id} role="radio" aria-checked={pref === t.id} onClick={() => setThemePref(t.id)} className={`min-h-11 rounded-xl border-2 border-b-4 font-extrabold ${pref === t.id ? 'border-primary-dark bg-primary text-white' : 'border-border'}`}>{t.label}</button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Auto follows your phone or computer setting. Saved on this device.</p>
      <div className="mb-1 mt-4 text-sm font-bold" id="furigana-label">Furigana (small kana over kanji)</div>
      <div role="radiogroup" aria-labelledby="furigana-label" className="grid grid-cols-3 gap-2">
        {FURIGANA.map((f) => (
          <button key={f.id} role="radio" aria-checked={furigana === f.id} onClick={() => furiganaPref.set(f.id)} className={`min-h-11 rounded-xl border-2 border-b-4 px-1 text-sm font-extrabold ${furigana === f.id ? 'border-primary-dark bg-primary text-white' : 'border-border'}`}>{f.label}</button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Hide in quizzes keeps furigana on study cards, word pages and answer notes, but hides it while you are being tested. Romaji is never affected. Saved on this device.</p>
      <div className="mb-1 mt-4 text-sm font-bold" id="sound-label">Sounds and pronunciation</div>
      <div role="radiogroup" aria-labelledby="sound-label" className="grid grid-cols-2 gap-2">
        {([true, false] as const).map((on) => (
          <button key={String(on)} role="radio" aria-checked={sound === on} onClick={() => setSoundOn(on)} className={`min-h-11 rounded-xl border-2 border-b-4 font-extrabold ${sound === on ? 'border-primary-dark bg-primary text-white' : 'border-border'}`}>{on ? 'On' : 'Off'}</button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Plays answer sounds and reads new words aloud. Speaker buttons always work. Check your volume if you hear nothing.</p>
      {hasAudioSession() ? (
        <>
          <div className="mb-1 mt-4 text-sm font-bold" id="silent-label">On iPhone silent mode</div>
          <div role="radiogroup" aria-labelledby="silent-label" className="grid grid-cols-2 gap-2">
            {([false, true] as const).map((on) => (
              <button key={String(on)} role="radio" aria-checked={onSilent === on} onClick={() => setPlayOnSilent(on)} className={`min-h-11 rounded-xl border-2 border-b-4 px-2 text-sm font-extrabold ${onSilent === on ? 'border-primary-dark bg-primary text-white' : 'border-border'}`}>{on ? 'Play anyway' : 'Stay quiet'}</button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">{onSilent ? 'Sounds play even on silent, but your music from other apps pauses while Nihongo Dojo is open.' : 'Sounds mix with your music. When the ring/silent switch is on silent, the app stays quiet too.'}</p>
        </>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => { play('correct'); setTimeout(() => setSoundInfo(soundStatus()), 400); }} className="min-h-11 rounded-xl border-2 border-b-4 border-border px-4 font-extrabold text-blue-dark">Test answer sound</button>
        <button type="button" data-speaks onClick={() => speak('こんにちは')} className="min-h-11 rounded-xl border-2 border-b-4 border-border px-4 font-extrabold text-blue-dark">Test voice</button>
      </div>
      {soundInfo ? <p className="mt-2 text-xs text-muted" aria-live="polite">{soundInfo}</p> : null}
    </Card>
  );
}

export default function SettingsPage() {
  const settings = useSettings();
  const writing = writingPref.use();
  const tries = writeTriesPref.use();
  const hideEnglish = hideEnglishPref.use();
  const [pending, setPending] = useState<{ summary: Record<string, number>; apply(): Promise<void> } | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const [backupMsg, setBackupMsg] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [working, setWorking] = useState(false);

  const doExport = async () => downloadBlob(await exportBackup(), `jlpt-backup-${new Date().toISOString().slice(0, 10)}.json`);
  const doImportPick = async (file: File | undefined) => {
    if (!file) return;
    setBackupMsg('');
    try { setPending(await readBackup(file)); } catch (e) { setBackupMsg(e instanceof Error ? e.message : 'That file is not a valid backup.'); }
  };
  const closeReset = () => { setResetOpen(false); setTyped(''); };

  return (
    <div className="mx-auto grid max-w-xl grid-cols-1 gap-4 px-4 py-5 md:max-w-none lg:block lg:columns-2 lg:gap-4 lg:*:mb-4 lg:*:break-inside-avoid">
      <BackButton fallback="/" phoneOnly />
      {/* Wide screens: cards flow down two columns, so a short card leaves no gap beside a tall one. */}
      <h1 className="text-2xl font-extrabold lg:[column-span:all]">Settings</h1>
      <Account />

      <Card>
        <H>Study</H>
        <div className="mb-1 text-sm font-bold" id="goal-label">Daily goal (XP)</div>
        <div role="radiogroup" aria-labelledby="goal-label" className="mb-4 grid grid-cols-4 gap-2">
          {GOALS.map((g) => (
            <button key={g} role="radio" aria-checked={settings.goal === g} onClick={() => saveSettings({ goal: g })} className={`min-h-11 rounded-xl border-2 border-b-4 font-extrabold ${settings.goal === g ? 'border-primary-dark bg-primary text-white' : 'border-border'}`}>{g}</button>
          ))}
        </div>
        <label className="mb-4 flex items-center gap-3 text-sm font-bold">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={writing} onChange={(e) => writingPref.set(e.target.checked)} />
          <span>Writing questions<span className="block text-xs font-normal text-muted">Draw kana and kanji stroke by stroke in lessons and reviews. The Writing game always works. Saved on this device.</span></span>
        </label>
        {writing ? (
          <div role="group" aria-labelledby="tries-label" className="mb-4 pl-8 text-sm font-bold">
            <div id="tries-label">Tries in reviews<span className="block text-xs font-normal text-muted">Wrong strokes before a writing answer counts as wrong.</span></div>
            <div className="mt-2 flex gap-4">
              {(['kana', 'kanji'] as const).map((k) => (
                <label key={k} className="flex items-center gap-2">{k === 'kana' ? 'Kana' : 'Kanji'}
                  <select aria-label={k === 'kana' ? 'Kana tries' : 'Kanji tries'} className="min-h-11 rounded-xl border-2 border-border bg-surface px-3 text-base font-extrabold" value={tries[k]} onChange={(e) => writeTriesPref.set({ ...tries, [k]: Number(e.target.value) })}>
                    {WRITE_TRIES_CHOICES.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </div>
        ) : null}
        <label className="mb-4 flex items-center gap-3 text-sm font-bold">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={hideEnglish} onChange={(e) => hideEnglishPref.set(e.target.checked)} />
          <span>Hide the English of example sentences<span className="block text-xs font-normal text-muted">Try the Japanese first, then tap Show English. Saved on this device.</span></span>
        </label>
        <label className="mb-4 block text-sm font-bold">New items per day
          <input className={input} type="number" min={1} max={100} value={settings.newPerDay} onChange={(e) => { const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= 100) void saveSettings({ newPerDay: n }); }} />
        </label>
        <label className="mb-4 block text-sm font-bold">Reviews per day
          <input className={input} type="number" min={10} max={500} key={settings.reviewsPerDay ?? SRS.reviewsPerDay} defaultValue={settings.reviewsPerDay ?? SRS.reviewsPerDay}
            onBlur={(e) => { const n = Math.min(500, Math.max(10, Math.round(Number(e.target.value)) || SRS.reviewsPerDay)); e.target.value = String(n); void saveSettings({ reviewsPerDay: n }); }} />
          <span className="block text-xs font-normal text-muted">10 to 500. The most overdue come first; the rest wait, and new lessons pause until you catch up.</span>
        </label>
        <label className="block text-sm font-bold">Exam date
          <div className="flex min-w-0 gap-2">
            <input className={input} type="date" value={settings.examDate ?? ''} onChange={(e) => saveSettings({ examDate: e.target.value || null })} />
            {settings.examDate && <Button variant="outline" onClick={() => saveSettings({ examDate: null })}>Clear</Button>}
          </div>
        </label>
      </Card>

      <Card>
        <H>How progress works</H>
        <p className="mb-2 text-sm text-muted">Skill points, levels, XP, streak and the rank that is coming.</p>
        <Link to="/guide" className="inline-flex min-h-11 items-center rounded-xl border-2 border-b-4 border-border px-4 font-extrabold text-blue-dark">Open the guide</Link>
      </Card>

      <Appearance />

      <Card>
        <H>Backup</H>
        <p className="mb-2 text-sm text-muted">Export a file with all your progress, or restore one. Restoring replaces what is on this device and your account.</p>
        <div className="grid grid-cols-1 gap-2">
          <Button variant="outline" onClick={doExport}>Export backup</Button>
          <Button variant="outline" onClick={() => importRef.current?.click()}>Import backup</Button>
          <input ref={importRef} type="file" className="hidden" accept="application/json,.json" aria-label="Backup file" onChange={(e) => { void doImportPick(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        {backupMsg && <p role="alert" className="mt-2 text-sm font-bold text-danger">{backupMsg}</p>}
      </Card>

      <AppUpdate />

      <Card>
        <H>Reset progress</H>
        <p className="mb-2 text-sm text-muted">Deletes all progress, XP, streak and My bank on this device and your account.</p>
        <Button variant="danger" onClick={() => setResetOpen(true)}>Reset progress</Button>
      </Card>

      <Card>
        <H>Credits and licenses</H>
        <a className="mb-3 inline-flex items-center gap-2 rounded-full border-2 border-border bg-surface px-3 py-1.5 text-sm font-bold" href="https://github.com/alfandysurya" target="_blank" rel="noreferrer" aria-label="Made by alfandysurya on GitHub">
          <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"/></svg>
          <span>Made by alfandysurya</span>
        </a>
        <ul className="space-y-2 text-sm">
          <li>Kanji data from KANJIDIC via kanjiapi.dev, © EDRDG, <a className="font-bold text-blue" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>.</li>
          <li>Word lists from open-anki-jlpt-decks, MIT license.</li>
          <li>Example sentences from <a className="font-bold text-blue" href="https://tatoeba.org" target="_blank" rel="noreferrer">Tatoeba.org</a> (CC BY 2.0 FR), via Kanjium. Sentences without that credit under them are our own.</li>
          <li>Kanji parts and sound families from <a className="font-bold text-blue" href="https://github.com/mifunetoshiro/kanjium" target="_blank" rel="noreferrer">Kanjium</a> and KRADFILE (© EDRDG, Michael Raine, James Rose), CC BY-SA 4.0.</li>
          <li>Stroke order from <a className="font-bold text-blue" href="https://kanjivg.tagaini.net" target="_blank" rel="noreferrer">KanjiVG</a> (© Ulrich Apel), <a className="font-bold text-blue" href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>.</li>
          <li>WanaKana for romaji to kana input, MIT license.</li>
        </ul>
      </Card>

      <Modal open={!!pending} title="Restore this backup?" onClose={() => setPending(null)}
        actions={<>
          <Button variant="danger" disabled={working} onClick={async () => { setWorking(true); try { await pending!.apply(); setBackupMsg(''); setPending(null); } catch (e) { setBackupMsg(e instanceof Error ? e.message : 'Restore failed.'); setPending(null); } finally { setWorking(false); } }}>Replace my data</Button>
          <Button variant="outline" onClick={() => setPending(null)}>Cancel</Button>
        </>}>
        <ul className="mb-2">{pending && Object.entries(pending.summary).map(([k, v]) => <li key={k}>{k}: {v}</li>)}</ul>
        This replaces your current progress on every device. Unsynced changes on other devices are dropped.
      </Modal>

      <Modal open={resetOpen} title="Reset all progress?" onClose={closeReset}
        actions={<>
          <Button variant="danger" disabled={typed !== 'RESET' || working} onClick={async () => { setWorking(true); try { await resetProgress(); closeReset(); } finally { setWorking(false); } }}>Reset everything</Button>
          <Button variant="outline" onClick={closeReset}>Cancel</Button>
        </>}>
        <p className="mb-2">This cannot be undone. Type <b>RESET</b> to confirm.</p>
        <input aria-label="Type RESET to confirm" className={input} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" />
      </Modal>
    </div>
  );
}
