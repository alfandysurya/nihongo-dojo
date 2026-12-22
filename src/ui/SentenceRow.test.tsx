import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SentenceRow } from './SentenceRow';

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
  fireEvent.click(screen.getByRole('button'));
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
  fireEvent.click(screen.getByRole('button'));
  wait(520);
  expect(lit()).toBe('私 Watashi');
  wait(3000);
  expect(lit()).toBe('飲 む nomu');
  speech.speaking = false; wait(80);
  expect(lit()).toBe('');
});
