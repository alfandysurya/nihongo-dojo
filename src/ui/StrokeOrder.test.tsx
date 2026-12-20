import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrokeOrder } from './StrokeOrder';

afterEach(cleanup);

describe('StrokeOrder', () => {
  const strokes = ['M10,10 L50,50', 'M20,80 L90,80', 'M60,10 L60,90'];
  it('draws one path per stroke', () => {
    const { container } = render(<StrokeOrder strokes={strokes} label="さ" />);
    expect(container.querySelectorAll('svg path')).toHaveLength(3);
    expect(screen.getByRole('img', { name: 'さ strokes' })).toBeTruthy();
  });
  it('shows stroke numbers after pressing play', () => {
    const { container } = render(<StrokeOrder strokes={strokes} label="さ" />);
    expect(container.querySelectorAll('svg text')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button'));
    expect(container.querySelectorAll('svg text').length).toBeGreaterThan(0);
  });
});
