import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { bind, unbind } from 'wanakana';
import { finalizeKanaInput } from '../domain/grading';

export interface KanaInputHandle {
  /** Finalise the value and call onSubmit (same as pressing Enter). */
  submit(): void;
  focus(): void;
  clear(): void;
}

/** Romaji-to-kana input. UNCONTROLLED: WanaKana rewrites the value, React only reads it from the ref on submit. */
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

  useEffect(() => {
    const input = el.current;
    if (!input) return;
    bind(input, { IMEMode: script === 'k' ? 'toKatakana' : 'toHiragana' });
    return () => unbind(input);
  }, [script]);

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
      onChange?.(false);
    },
  }));

  return (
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
      onInput={(e) => onChange?.(e.currentTarget.value.trim().length > 0)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !disabled && !e.nativeEvent.isComposing) {
          e.preventDefault();
          submit();
        }
      }}
      onAnimationEnd={() => setShaking(false)}
      className={`w-full rounded-xl border-2 border-border bg-surface-2 px-4 py-3 text-center text-[24px] font-bold text-text outline-none focus-visible:border-blue focus-visible:outline-3 focus-visible:outline-blue/40 ${shaking ? 'shake border-danger' : ''}`}
    />
  );
}
