import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { toKana } from 'wanakana';
import { KanaInput } from './KanaInput';

// Independent of the domain implementation: same contract as finalizeKanaInput.
vi.mock('../domain/grading', () => ({
  finalizeKanaInput: (value: string, script: 'h' | 'k') => {
    const kana = toKana(value, { IMEMode: false });
    return { kana: script === 'k' ? kana : kana, hasLatin: /[a-z]/i.test(kana) };
  },
}));

afterEach(cleanup);

describe('KanaInput', () => {
  it('shows kana while typing romaji', () => {
    render(<KanaInput script="h" onSubmit={() => {}} />);
    const input = screen.getByLabelText(/reading/i) as HTMLInputElement;
    for (const v of ['s', 'sh', 'shi']) fireEvent.input(input, { target: { value: v } });
    expect(input.value).toBe('し');
  });

  it('submits the kana on Enter', () => {
    const onSubmit = vi.fn();
    render(<KanaInput script="h" onSubmit={onSubmit} />);
    const input = screen.getByLabelText(/reading/i) as HTMLInputElement;
    for (const v of ['s', 'sh', 'shi']) fireEvent.input(input, { target: { value: v } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledWith('し');
  });

  it('does not grade when Latin letters remain', () => {
    const onSubmit = vi.fn();
    render(<KanaInput script="h" onSubmit={onSubmit} />);
    const input = screen.getByLabelText(/reading/i) as HTMLInputElement;
    input.value = 'xq';
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input.className).toContain('shake');
  });
});
