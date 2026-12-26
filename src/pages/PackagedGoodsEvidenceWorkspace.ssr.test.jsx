import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PackagedGoodsEvidenceWorkspace from './PackagedGoodsEvidenceWorkspace.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { createPackagedGoodsGovernanceEngine } from '../services/packagedGoodsEvidenceService.js';
import { setCurrentActor } from '../services/accessControl.js';
import {
  SYNTHETIC_ADMIN_ACTOR,
  SYNTHETIC_CITIZEN_ACTOR,
  SYNTHETIC_REFERENCE_DATE,
} from '../data/__fixtures__/packagedGoodsFixtures.js';

describe('PackagedGoodsEvidenceWorkspace SSR verification (#6123)', () => {
  beforeEach(() => {
    setCurrentActor(null);
  });

  afterEach(() => {
    setCurrentActor(null);
  });

  it('renders disclaimer, progress bar, accessible tablist, and default check form', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider>
        <PackagedGoodsEvidenceWorkspace
          referenceDate={SYNTHETIC_REFERENCE_DATE}
          initialOffline={false}
        />
      </LanguageProvider>
    );
    expect(html).toContain('NOT a government authority');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('Printed MRP');
    expect(html).toContain('Allow saving a redacted draft in this browser');
    expect(html).not.toContain('You appear to be offline');
  });

  it('renders required vs optional checklist tab and user-vs-official chronology tab', () => {
    const checklistHtml = renderToStaticMarkup(
      <LanguageProvider>
        <PackagedGoodsEvidenceWorkspace
          initialTab="checklist"
          referenceDate={SYNTHETIC_REFERENCE_DATE}
          initialOffline={false}
        />
      </LanguageProvider>
    );
    expect(checklistHtml).toContain('Required evidence');
    expect(checklistHtml).toContain('Optional evidence');

    const chronologyHtml = renderToStaticMarkup(
      <LanguageProvider>
        <PackagedGoodsEvidenceWorkspace
          initialTab="chronology"
          referenceDate={SYNTHETIC_REFERENCE_DATE}
          initialOffline={false}
        />
      </LanguageProvider>
    );
    expect(chronologyHtml).toContain('NEVER presented as official case status');
    expect(chronologyHtml).toContain('User-entered note (personal)');
    expect(chronologyHtml).toContain('Official reference (requires ID)');
  });

  it('renders separated 5-tier jurisdictions and explicit stale/conflicting/superseded/incomplete/unavailable flags', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider>
        <PackagedGoodsEvidenceWorkspace
          initialTab="channels"
          referenceDate={SYNTHETIC_REFERENCE_DATE}
          initialOffline={false}
        />
      </LanguageProvider>
    );
    expect(html).toContain('National (Central)');
    expect(html).toContain('State / UT');
    expect(html).toContain('District');
    expect(html).toContain('Municipal / Local Body');
    expect(html).toContain('Agency-Specific');
    expect(html).toContain('Flag: Superseded');
    expect(html).toContain('Flag: Conflicting');
    expect(html).toContain('Flag: Stale');
    expect(html).toContain('Flag: Incomplete');
    expect(html).toContain('Flag: Unavailable');
    expect(html).toContain('Source version &amp; amendment history');
  });

  it('renders loading, error/retry, and offline states', () => {
    const loadingHtml = renderToStaticMarkup(
      <LanguageProvider>
        <PackagedGoodsEvidenceWorkspace
          initialLoading
          referenceDate={SYNTHETIC_REFERENCE_DATE}
        />
      </LanguageProvider>
    );
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain('Loading packaged-goods guide');

    const errorHtml = renderToStaticMarkup(
      <LanguageProvider>
        <PackagedGoodsEvidenceWorkspace
          initialError="Simulated load error"
          referenceDate={SYNTHETIC_REFERENCE_DATE}
        />
      </LanguageProvider>
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('Retry loading');

    const offlineHtml = renderToStaticMarkup(
      <LanguageProvider>
        <PackagedGoodsEvidenceWorkspace
          initialOffline
          referenceDate={SYNTHETIC_REFERENCE_DATE}
        />
      </LanguageProvider>
    );
    expect(offlineHtml).toContain('You appear to be offline');
  });

  it('enforces reviewer moderation queue visibility by RBAC role', () => {
    const engine = createPackagedGoodsGovernanceEngine({ enforceClientPermission: true });
    engine.submitSourceFlag({
      sourceId: 'src-nat-emaap',
      flagType: 'stale',
      note: 'Portal needs periodic re-verification against live site.',
    });

    setCurrentActor(SYNTHETIC_CITIZEN_ACTOR);
    const citizenHtml = renderToStaticMarkup(
      <LanguageProvider>
        <PackagedGoodsEvidenceWorkspace
          initialTab="summary"
          governanceEngine={engine}
          referenceDate={SYNTHETIC_REFERENCE_DATE}
        />
      </LanguageProvider>
    );
    expect(citizenHtml).not.toContain('Reviewer Moderation Queue');
    expect(citizenHtml).toContain('Plain-Language Glossary');

    setCurrentActor(SYNTHETIC_ADMIN_ACTOR);
    const adminHtml = renderToStaticMarkup(
      <LanguageProvider>
        <PackagedGoodsEvidenceWorkspace
          initialTab="summary"
          governanceEngine={engine}
          referenceDate={SYNTHETIC_REFERENCE_DATE}
        />
      </LanguageProvider>
    );
    expect(adminHtml).toContain('Reviewer Moderation Queue');
    expect(adminHtml).toContain('Auditable Change History');
  });
});
