import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';
import { NetworkProvider } from '../context/NetworkContext';

const renderHome = () => renderToStaticMarkup(
  <NetworkProvider>
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  </NetworkProvider>
);

describe('Home Page Hero Hierarchy & Accessibility (#564, #565)', () => {
  beforeEach(() => {
    if (typeof globalThis.window === 'undefined') {
      globalThis.window = globalThis;
    }
  });

  it('renders hero title and supports reduced-motion static rendering', () => {
    globalThis.window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }));

    const html = renderHome();

    expect(html).toContain('Simplify Complex');
    expect(html).toContain('The New Standard for Civic Assistance');
    expect(html).toContain('Civic Help Setu turns civic processes into clear, actionable steps');
    expect(html).toContain('How Civic Help Setu Works');

    // Confirm no legacy CivicBridge in visible markup
    expect(html).not.toContain('CivicBridge');
  });

  it('renders primary search and essential action buttons with balanced spacing', () => {
    globalThis.window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }));

    const html = renderHome();

    expect(html).toContain('Explore All Guides');
    expect(html).toContain('Life-Event Navigator');
    expect(html).toContain('Try AI Assistant');
    expect(html).toContain('Offline Relief Camps &amp; SOS');
    expect(html).toContain('Emergency help — view helplines');
    expect(html).toContain('Choose what you need');
    expect(html).toContain('Check eligibility');
    expect(html).toContain('Nearby offices');
    expect(html).toContain('Track an application');
    expect(html).toContain('AI assistant');
    expect(html).toContain('We link to official government portals; we do not submit applications for you.');
    expect(html).toContain('Supported voice languages');
  });

  it('provides accessible pause/resume control for active animation', () => {
    globalThis.window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }));

    const html = renderHome();

    expect(html).toContain('Pause Animation');
    expect(html).toContain('aria-label="Pause hero text animation"');
    expect(html).toContain('aria-live="polite"');
  });
  it('explains the service journey with accurate, non-government-affiliation language', () => {
    globalThis.window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true, addListener: vi.fn(), removeListener: vi.fn(),
      addEventListener: vi.fn(), removeEventListener: vi.fn()
    }));
    const html = renderHome();
    expect(html).toContain('Find the right civic service with confidence');
    expect(html).toContain('Choose a service');
    expect(html).toContain('Review the requirements');
    expect(html).toContain('Continue to the official portal');
    expect(html).toContain('Applications and decisions are handled by the responsible authority');
    expect(html).toContain('Browse service guides');
  });

  it('keeps the three-step journey ordered and labelled for assistive technology', () => {
    globalThis.window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true, addListener: vi.fn(), removeListener: vi.fn(),
      addEventListener: vi.fn(), removeEventListener: vi.fn()
    }));
    const html = renderHome();
    expect(html).toContain('aria-label="The three steps to use Civic Help Setu"');
    const choose = html.indexOf('Choose a service');
    const review = html.indexOf('Review the requirements');
    const portal = html.indexOf('Continue to the official portal');
    expect(choose).toBeGreaterThan(-1);
    expect(review).toBeGreaterThan(choose);
    expect(portal).toBeGreaterThan(review);
  });

  it('retains the independent-platform disclaimer and avoids promising outcomes', () => {
    globalThis.window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true, addListener: vi.fn(), removeListener: vi.fn(),
      addEventListener: vi.fn(), removeEventListener: vi.fn()
    }));
    const html = renderHome();
    expect(html).toContain('independent civic assistance platform');
    expect(html).toContain('we do not submit applications for you');
    expect(html).not.toContain('guaranteed approval');
    expect(html).not.toContain('exact service required');
  });

  it('offers a direct route into the service directory from the introduction', () => {
    globalThis.window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true, addListener: vi.fn(), removeListener: vi.fn(),
      addEventListener: vi.fn(), removeEventListener: vi.fn()
    }));
    const html = renderHome();
    expect(html).toContain('href="/services"');
    expect(html).toContain('Browse service guides');
    expect(html).toContain('Search or browse the directory by category');
  });

  it('renders aligned homepage statistics using current catalogue and tool counts', () => {
    globalThis.window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true, addListener: vi.fn(), removeListener: vi.fn(),
      addEventListener: vi.fn(), removeEventListener: vi.fn()
    }));
    const html = renderHome();
    expect(html).toContain('aria-label="Civic Help Setu at a glance"');
    expect(html).toContain('Service guides');
    expect(html).toContain('Browse categories');
    expect(html).toContain('Voice languages');
    expect(html).toContain('Quick actions');
    expect(html).toContain('home-statistics-card__number');
    expect(html).toContain('not measures of government service delivery or outcomes');
  });

});
