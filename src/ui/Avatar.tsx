import { useRef } from 'react';
import { AVATARS, isPhoto, photoToAvatar, setAvatar, useAvatar } from '../app/avatar';

export function Avatar({ size = 40, className = '' }: { size?: number; className?: string }) {
  const v = useAvatar();
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 ring-2 ring-border ${className}`} style={{ width: size, height: size, fontSize: size * 0.58 }}>
      {isPhoto(v) ? <img src={v} alt="" className="h-full w-full object-cover" /> : <span className="leading-none">{v}</span>}
    </span>
  );
}

/** Grid of emoji avatars plus "Use a photo". */
export function AvatarPicker({ onPicked }: { onPicked?: () => void }) {
  const v = useAvatar();
  const file = useRef<HTMLInputElement>(null);
  const pick = (a: string) => { setAvatar(a); onPicked?.(); };
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-2">
        {AVATARS.map((a) => (
          <button key={a} type="button" aria-label={`Avatar ${a}`} aria-pressed={v === a} onClick={() => pick(a)}
            className={`grid aspect-square place-items-center rounded-xl border-2 text-2xl ${v === a ? 'border-blue bg-blue/10' : 'border-border'}`}>{a}</button>
        ))}
      </div>
      <button type="button" className="w-full rounded-xl border-2 border-border py-2 text-sm font-extrabold" onClick={() => file.current?.click()}>
        {isPhoto(v) ? '📷 Change photo' : '📷 Use a photo'}
      </button>
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0];
        if (f) pick(await photoToAvatar(f));
        e.target.value = '';
      }} />
    </div>
  );
}
