import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { SwarmCanvas } from '../components/SwarmCanvas';

function mockCanvasContext() {
  const ctx = {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    lineWidth: 1,
    strokeStyle: '',
    fillStyle: '',
  };
  return vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
}

describe('SwarmCanvas animation accessibility and lifecycle', () => {
  it('draws a static frame without requestAnimationFrame when prefers-reduced-motion is active', () => {
    const ctxSpy = mockCanvasContext();
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame');
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    });

    const { container, unmount } = render(<SwarmCanvas />);
    expect(container.querySelector('canvas')).toHaveAttribute('aria-hidden', 'true');
    expect(rafSpy).not.toHaveBeenCalled();

    unmount();
    ctxSpy.mockRestore();
    rafSpy.mockRestore();
  });

  it('starts and cleans up animation frame when reduced motion is disabled', () => {
    const ctxSpy = mockCanvasContext();
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42);
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });

    const { unmount } = render(<SwarmCanvas density="normal" tone="dark" />);
    expect(rafSpy).toHaveBeenCalledTimes(1);

    unmount();
    expect(cancelSpy).toHaveBeenCalledWith(42);

    ctxSpy.mockRestore();
    rafSpy.mockRestore();
    cancelSpy.mockRestore();
  });
});
