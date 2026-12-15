import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { furiganaPref, hideFurigana, QuizModeContext } from '../app/furiganaPref';
import { Ruby } from './Ruby';

const segs: [string, string?][] = [['食', 'た'], ['べる']];
const yes = () => true;

afterEach(() => { localStorage.clear(); });

describe('hideFurigana', () => {
  it('follows the preference and quiz mode', () => {
    expect(hideFurigana('always', true)).toBe(false);
    expect(hideFurigana('quiz', true)).toBe(true);
    expect(hideFurigana('quiz', false)).toBe(false);
    expect(hideFurigana('never', false)).toBe(true);
  });
  it('defaults to always and ignores junk', () => {
    expect(furiganaPref.get()).toBe('always');
    localStorage.setItem('nd-furigana', 'bogus');
    expect(furiganaPref.get()).toBe('always');
  });
});

describe('Ruby', () => {
  const count = (quiz: boolean) => render(<QuizModeContext.Provider value={quiz}><Ruby segments={segs} showRuby={yes} /></QuizModeContext.Provider>).container.querySelectorAll('rt').length;
  it('shows ruby by default', () => { expect(count(true)).toBe(1); });
  it('hide in quizzes: hidden only in quiz mode', () => {
    furiganaPref.set('quiz');
    expect(count(true)).toBe(0);
    expect(count(false)).toBe(1);
  });
  it('never: hidden everywhere', () => {
    furiganaPref.set('never');
    expect(count(false)).toBe(0);
  });
});
