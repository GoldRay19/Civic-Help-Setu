import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import AnimalBiteCareLocatorWorkspace from './AnimalBiteCareLocatorWorkspace.jsx';
import OfficialSourcePanel from '../components/animalBite/OfficialSourcePanel.jsx';
import GlossaryPanel from '../components/animalBite/GlossaryPanel.jsx';
import ReviewControlsPanel from '../components/animalBite/ReviewControlsPanel.jsx';
import { INITIAL_SOURCE_RECORDS, UI_COPY } from '../data/animalBiteReferralData.js';
import { clearWorkspaceDraft } from '../services/animalBiteReferralStorage.js';
import { setCurrentActor } from '../services/accessControl.js';

function renderWorkspace() {
  return renderToStaticMarkup(
    <MemoryRouter>
      <AnimalBiteCareLocatorWorkspace />
    </MemoryRouter>
  );
}

describe('Animal Bite First-Response and Care Locator workspace', () => {
  beforeEach(() => {
    clearWorkspaceDraft();
    setCurrentActor(null);
  });

  afterEach(() => {
    clearWorkspaceDraft();
    setCurrentActor(null);
  });

  it('renders safety guidance, non-authority disclaimer, privacy notice, and companion links', () => {
    const html = renderWorkspace();
    expect(html).toContain('Animal Bite First-Response and Care Locator');
    expect(html).toContain('not a government authority');
    expect(html).toContain('Do not enter Aadhaar numbers');
    expect(html).toContain('State or UT');
    expect(html).toContain('/stray-animal-workspace');
    expect(html).toContain('/learn/municipal-stray-animal-sterilization-vaccination-contacts');
  });

  it('renders accessible tablist, progressbar, required/optional evidence checklist, and user-note integrity labels', () => {
    const html = renderWorkspace();
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Checklist completion"');
    expect(html).toContain('Required');
    expect(html).toContain('Optional');
    expect(html).toContain('NOT an official case status');
  });

  it('renders jurisdiction-separated official sources with stale, conflicting, unavailable, incomplete, and superseded badges', () => {
    const html = renderToStaticMarkup(
      <OfficialSourcePanel
        records={INITIAL_SOURCE_RECORDS}
        lang="en"
        isOffline={true}
        onFlagSubmit={() => ({ ok: true })}
      />
    );
    expect(html).toContain('National (Union)');
    expect(html).toContain('State / UT');
    expect(html).toContain('District Health Office');
    expect(html).toContain('Municipal / Local Body');
    expect(html).toContain('Statutory Board / Agency');
    expect(html).toContain('Verified');
    expect(html).toContain('Stale — re-check');
    expect(html).toContain('Conflicting info');
    expect(html).toContain('Unavailable');
    expect(html).toContain('Incomplete');
    expect(html).toContain('Superseded');
    expect(html).toContain('Offline mode');
  });

  it('renders plain-language glossary terms in English and Hindi', () => {
    const enHtml = renderToStaticMarkup(<GlossaryPanel lang="en" copy={UI_COPY.en} />);
    expect(enHtml).toContain('PEP (Post-Exposure Prophylaxis)');
    expect(enHtml).toContain('ABC (Animal Birth Control)');

    const hiHtml = renderToStaticMarkup(<GlossaryPanel lang="hi" copy={UI_COPY.hi} />);
    expect(hiHtml).toContain('सरल भाषा शब्दावली');
    expect(hiHtml).toContain('रेबीज़');
  });

  it('gates review controls behind admin permission', () => {
    const citizenHtml = renderToStaticMarkup(
      <ReviewControlsPanel
        records={INITIAL_SOURCE_RECORDS}
        flags={[]}
        auditLog={[]}
        onAddRecord={() => ({ ok: false })}
        onReviewRecord={() => ({ ok: false })}
      />
    );
    expect(citizenHtml).toContain('Read-only view');
    expect(citizenHtml).not.toContain('Add a public reference record');

    setCurrentActor({ id: 'admin-1', role: 'admin', username: 'Reviewer' });
    const adminHtml = renderToStaticMarkup(
      <ReviewControlsPanel
        records={INITIAL_SOURCE_RECORDS}
        flags={[]}
        auditLog={[]}
        onAddRecord={() => ({ ok: true })}
        onReviewRecord={() => ({ ok: true })}
      />
    );
    expect(adminHtml).toContain('Add a public reference record');
    expect(adminHtml).toContain('Auditable change history');
  });
});
