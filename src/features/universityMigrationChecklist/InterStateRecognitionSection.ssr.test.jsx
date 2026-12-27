import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import InterStateRecognitionSection from './InterStateRecognitionSection.jsx';
import CollegeMigrationEligibilityWorkspace from '../../pages/CollegeMigrationEligibilityWorkspace.jsx';

describe('InterStateRecognitionSection SSR & accessibility (#6097)', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <InterStateRecognitionSection initialNow={new Date('2026-12-27T00:00:00Z')} />
    </MemoryRouter>
  );

  it('renders non-authority disclaimer and required provenance labels', () => {
    expect(html).toContain('Independent civic-information tool');
    expect(html).toContain('not a government authority');
    expect(html).toContain('Issuing authority:');
    expect(html).toContain('Effective / published:');
    expect(html).toContain('Last verified:');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('keeps all 5 jurisdiction tiers and data-quality flags visible', () => {
    expect(html).toContain('data-jurisdiction-tier="national"');
    expect(html).toContain('data-jurisdiction-tier="state"');
    expect(html).toContain('data-jurisdiction-tier="district"');
    expect(html).toContain('data-jurisdiction-tier="municipal"');
    expect(html).toContain('data-jurisdiction-tier="agency_specific"');

    expect(html).toContain('VERIFIED');
    expect(html).toContain('UNVERIFIED');
    expect(html).toContain('STALE');
    expect(html).toContain('CONFLICTING');
    expect(html).toContain('INCOMPLETE');
    expect(html).toContain('UNAVAILABLE');
  });

  it('distinguishes user-entered notes from official status and separates evidence tiers', () => {
    expect(html).toContain('User-entered note — NOT official status');
    expect(html).toContain('Required evidence');
    expect(html).toContain('Conditional evidence');
    expect(html).toContain('Optional / situational evidence');
    expect(html).toContain('Plain-language glossary');
  });

  it('pairs controls with labels and exposes ARIA live/role attributes', () => {
    expect(html).toContain('aria-labelledby="umc-main-heading"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('role="note"');
    expect(html).toContain('for="umc-transition-select"');
    expect(html).toContain('for="umc-filter-jurisdiction"');
    expect(html).toContain('for="umc-ev-summary"');
  });

  it('integrates into CollegeMigrationEligibilityWorkspace without regressing existing headings', () => {
    const workspaceHtml = renderToStaticMarkup(
      <MemoryRouter>
        <CollegeMigrationEligibilityWorkspace />
      </MemoryRouter>
    );
    expect(workspaceHtml).toContain('College Migration and Eligibility Planner');
    expect(workspaceHtml).toContain('Do not enter Aadhaar numbers');
    expect(workspaceHtml).toContain('Previous institution');
    expect(workspaceHtml).toContain('Inter-State Recognition &amp; Institution Checklist');

    // Original 8-item checklist must appear before the new module's checkboxes
    const originalCheckIdx = workspaceHtml.indexOf('Previous issuing authority identified');
    const newModuleIdx = workspaceHtml.indexOf('umc-main-heading');
    expect(originalCheckIdx).toBeGreaterThan(-1);
    expect(newModuleIdx).toBeGreaterThan(originalCheckIdx);
  });
});
