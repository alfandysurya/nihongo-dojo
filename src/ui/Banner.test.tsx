import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Banner } from './Banner';

afterEach(cleanup);

describe('Banner', () => {
  it('success has an icon and text, not just colour', () => {
    render(<Banner kind="success" title="Nice!" />);
    expect(screen.getByRole('status').textContent).toContain('Nice!');
    expect(screen.getByRole('img', { name: 'Correct' })).toBeTruthy();
  });
  it('error is an alert and shows the correct answer', () => {
    render(<Banner kind="error" title="Correct answer:">ひと</Banner>);
    expect(screen.getByRole('alert').textContent).toContain('ひと');
    expect(screen.getByRole('img', { name: 'Incorrect' })).toBeTruthy();
  });
});
