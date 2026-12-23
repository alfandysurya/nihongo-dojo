import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { hideEnglishPref } from '../app/hideEnglishPref';
import type { TapWord } from '../content/types';
import { SentenceRow } from './SentenceRow';
import { StayHere } from './StayLink';

const pattern = { id: 'grammar:n5:masu', meaning: 'do / will do', parts: [{ slot: 'verb' }, { f: [['ます']], r: 'masu' }] };
const content = { wordById: new Map([['word:1', { id: 'word:1', written: '飲む', reading: 'のむ', meaning: 'to drink' }]]), grammarById: new Map([[pattern.id, pattern]]) };
vi.mock('../content/load', () => ({ useContent: () => content, loadGlossary: () => Promise.resolve({}) }));

class Utterance extends EventTarget {
  text: string; lang = ''; rate = 1; voice = null; onerror = null;
  constructor(text: string) { super(); this.text = text; }
}
let said: Utterance[];
const speech = { speaking: false, pending: false, paused: false, getVoices: () => [], resume() {}, cancel() { this.speaking = false; }, speak(u: Utterance) { this.speaking = true; said.push(u); } };

beforeEach(() => {
  vi.useFakeTimers(); said = []; speech.speaking = false; localStorage.clear();
  vi.stubGlobal('speechSynthesis', speech); vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
});
afterEach(() => { cleanup(); act(() => { said.at(-1)?.dispatchEvent(new Event('end')); }); vi.unstubAllGlobals(); vi.useRealTimers(); });

const show = () => render(<SentenceRow f={[['私', 'わたし'], ['はコーヒーを'], ['飲', 'の'], ['む。']]} romaji="Watashi wa kouhii o nomu." en="I drink coffee." spans={{ ja: [], r: [], en: [] }} />);
const lit = () => [...document.querySelectorAll('[data-sung=now]')].map((x) => x.textContent).join(' ');
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const send = (type: string) => act(() => { said.at(-1)!.dispatchEvent(new Event(type)); });

it('glows with the voice and stops with it', () => {
  show();
  expect(lit()).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Play pronunciation' }));
  expect(said[0]!.text).toBe('わたしはコーヒーをのむ。');
  send('start'); wait(80);
  expect(lit()).toBe('私 Watashi');
  wait(800); // 125 ms a beat at rate 0.85
  expect(lit()).toBe('コーヒー kouhii');
  send('end');
  expect(document.querySelector('.sung[data-sung]')).toBeNull();
});

it('still glows, and still stops, when the phone sends no events', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Play pronunciation' }));
  wait(520);
  expect(lit()).toBe('私 Watashi');
  wait(3000);
  expect(lit()).toBe('飲 む nomu');
  speech.speaking = false; wait(80);
  expect(lit()).toBe('');
});

it('counts from the real start when the voice is slow to begin', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Play pronunciation' }));
  wait(1200);
  send('start'); wait(80);
  expect(lit()).toBe('私 Watashi');
});

it('goes out when the app is hidden, or when a paused voice never ends', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Play pronunciation' }));
  send('start'); wait(8000);
  expect(lit()).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Play pronunciation' }));
  wait(300); // the stuck voice is cancelled first
  send('start'); wait(80);
  expect(lit()).toBe('私 Watashi');
  const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
  hidden.mockRestore();
  expect(lit()).toBe('');
});

const taps: TapWord[] = [[1, 2, 'p:を'], [2, 6, 'word:1', 'n5:masu']];
const tappable = (inLesson = false) => render(<MemoryRouter><StayHere.Provider value={inLesson}>
  <SentenceRow f={[['水', 'みず'], ['を'], ['飲', 'の'], ['みます。']]} romaji="Mizu o nomimasu." en="I drink water." words={taps} spans={{ ja: [], r: [], en: [] }} />
</StayHere.Provider></MemoryRouter>);

it('hides the English until you ask, unless Settings shows it', () => {
  show();
  expect(screen.queryByText('I drink coffee.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Show English' }));
  expect(screen.getByText('I drink coffee.')).toBeTruthy();
  cleanup();
  hideEnglishPref.set(false);
  show();
  expect(screen.getByText('I drink coffee.')).toBeTruthy();
});

it('says what a tapped word is, with links to its card and its grammar', () => {
  tappable();
  fireEvent.click(screen.getByText('みます'));
  const box = screen.getByRole('dialog', { name: '飲む' });
  expect(box.textContent).toContain('to drink');
  expect(box.textContent).toContain('飲みます (nomimasu)');
  expect([...box.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/grammar/n5/masu', '/word/word%3A1']);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.keyDown(screen.getByRole('button', { name: 'を' }), { key: 'Enter' });
  expect(screen.getByRole('dialog', { name: 'を' }).textContent).toContain('Marks what the action is done to');
});

it('never links out of a lesson or review', () => {
  tappable(true);
  fireEvent.click(screen.getByText('みます'));
  expect(screen.getByRole('dialog').textContent).toContain('do / will do');
  expect(document.querySelector('a')).toBeNull();
});
