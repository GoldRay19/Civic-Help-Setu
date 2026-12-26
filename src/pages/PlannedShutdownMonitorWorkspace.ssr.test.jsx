import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import PlannedShutdownMonitorWorkspace from './PlannedShutdownMonitorWorkspace';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
  AuthProvider: ({ children }) => children,
}));

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('PlannedShutdownMonitorWorkspace SSR render (#6125)', () => {
  it('renders semantic landmarks, disclaimer, tabs, illustrative labels, and controls without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/planned-shutdown-monitor']}>
        <LanguageProvider>
          <PlannedShutdownMonitorWorkspace storage={createMockStorage()} />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Skip to planned shutdown monitor workspace');
    expect(html).toContain('<main id="psm-main-content"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Civic Help Setu is not a government authority');
    expect(html).toContain('Illustrative Sample (Not Live)');
    expect(html).toContain('Official Record Only');
    expect(html).toContain('NOT Official Status');
    expect(html).toContain('Print Summary');
    expect(html).toContain('Export Checklist (.md)');
    expect(html).toContain('Export Summary (.json)');
  });

  it('shows offline banner and loading state when configured', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/planned-shutdown-monitor']}>
        <LanguageProvider>
          <PlannedShutdownMonitorWorkspace
            storage={createMockStorage()}
            initialOffline={true}
            loadInitialData={() => new Promise(() => {})}
          />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(html).toContain('data-testid="psm-offline-banner"');
    expect(html).toContain('data-testid="psm-loading-state"');
  });
});
