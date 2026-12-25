// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import GuideBackToTop from './GuideBackToTop';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('GuideBackToTop', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    window.requestAnimationFrame = (callback) => window.setTimeout(callback, 0);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });

  it('stays hidden near the top of a page', () => {
    render(<GuideBackToTop />);
    expect(screen.queryByRole('button', { name: /back to the top/i })).toBeNull();
  });

  it('appears after the reader scrolls down', async () => {
    render(<GuideBackToTop />);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 700 });
    fireEvent.scroll(window);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(screen.getByRole('button', { name: /back to the top/i })).toBeTruthy();
  });

  it('scrolls to the top and respects reduced-motion preference', async () => {
    const scrollTo = vi.fn();
    window.scrollTo = scrollTo;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true });
    render(<GuideBackToTop />);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 900 });
    fireEvent.scroll(window);
    await new Promise((resolve) => setTimeout(resolve, 5));
    fireEvent.click(screen.getByRole('button', { name: /back to the top/i }));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  });
});
