import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { toRomaji } from 'wanakana';
import { finalizeKanaInput } from '../domain/grading';
import { liveKana, type LiveKana } from '../domain/kanaTyping';

export interface KanaInputHandle {
  /** Finalise the value and call onSubmit (same as pressing Enter). */
  submit(): void;
  focus(): void;
  clear(): void;
}

/** Romaji-to-kana input. UNCONTROLLED: each keystroke is turned into kana in place (liveKana: a final n shows as ん
 *  at once), React only reads the value from the ref on submit. The romaji you typed shows underneath. */
export function KanaInput({ script, onSubmit, onChange, disabled, autoFocus, ariaLabel = 'Type the reading in romaji', handle }: {
  script: 'h' | 'k';
  onSubmit: (kana: string) => void;
  onChange?: (hasValue: boolean) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  ariaLabel?: string;
  handle?: Ref<KanaInputHandle>;
}) {
  const el = useRef<HTMLInputElement>(null);
  const [shaking, setShaking] = useState(false);
  const [shown, setShown] = useState('');
  const live = useRef<LiveKana>({ value: '', tail: '' });
  useEffect(() => { live.current = { value: '', tail: '' }; }, [script]);

  const onType = (input: HTMLInputElement) => {
    const raw = input.value;
    const atEnd = input.selectionStart === null || input.selectionStart === raw.length;
    const next = liveKana(live.current, raw, script, atEnd);
    live.current = next;
    if (next.value !== raw) {
      const fromEnd = raw.length - (input.selectionStart ?? raw.length);
      input.value = next.value;
      const pos = Math.max(0, next.value.length - fromEnd);
      try { input.setSelectionRange(pos, pos); } catch { /* not focused */ }
    }
    setShown(next.value);
    onChange?.(next.value.trim().length > 0);
  };

  const submit = () => {
    const value = el.current?.value ?? '';
    if (!value.trim()) return;
    const { kana, hasLatin } = finalizeKanaInput(value, script);
    if (hasLatin) {
      setShaking(true);
      return;
    }
    onSubmit(kana);
  };

  useImperativeHandle(handle, () => ({
    submit,
    focus: () => el.current?.focus(),
    clear: () => {
      if (el.current) el.current.value = '';
      live.current = { value: '', tail: '' };
      setShown('');
      onChange?.(false);
    },
  }));

  const romaji = shown ? toRomaji(shown) : '';
  return (
    <div className="space-y-1">
    <input
      ref={el}
      type="text"
      lang="ja"
      aria-label={ariaLabel}
      autoFocus={autoFocus}
      readOnly={disabled}
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      autoComplete="off"
      enterKeyHint="done"
      placeholder={script === 'k' ? 'カタカナ' : 'ひらがな'}
      onInput={(e) => { if (!(e.nativeEvent as InputEvent).isComposing) onType(e.currentTarget); }}
      onCompositionEnd={(e) => onType(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !disabled && !e.nativeEvent.isComposing) {
          e.preventDefault();
          submit();
        }
      }}
      onAnimationEnd={() => setShaking(false)}
      className={`w-full rounded-xl border-2 border-border bg-surface-2 px-4 py-3 text-center text-[24px] font-bold text-text outline-none focus-visible:border-blue focus-visible:outline-3 focus-visible:outline-blue/40 ${shaking ? 'shake border-danger' : ''}`}
    />
    <p aria-hidden className="min-h-5 text-center text-sm font-bold text-muted">{romaji ? <>you typed <span className="text-text">{romaji}</span></> : null}</p>
    </div>
  );
}
