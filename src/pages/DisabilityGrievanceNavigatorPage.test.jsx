// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import { ThemeProvider } from '../context/ThemeContext';
import { AccessibilityProvider } from '../context/AccessibilityContext';
import { NetworkProvider } from '../context/NetworkContext';
import DisabilityGrievanceNavigatorPage from './DisabilityGrievanceNavigatorPage';
import { DISABILITY_GRIEVANCE_OFFICES } from '../data/disabilityGrievanceNavigatorData';
import { ROUTE_PATTERNS } from '../utils/diagnostics';
import { LANGUAGE_KEY } from '../utils/languagePreference';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

const setInputValue = async (el, value) => {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
};

const renderPage = async (props = {}, initialRoute = '/disability-grievance-navigator') => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[initialRoute]}>
        <ThemeProvider>
          <AccessibilityProvider>
            <NetworkProvider>
              <LanguageProvider>
                <DisabilityGrievanceNavigatorPage
                  referenceDate="2026-12-19"
                  {...props}
                />
              </LanguageProvider>
            </NetworkProvider>
          </AccessibilityProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
  });
};

describe('DisabilityGrievanceNavigatorPage integration, privacy & accessibility flows', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root.unmount();
      });
    }
    container?.remove();
    container = null;
    root = null;
    vi.restoreAllMocks();
  });

  it('registers navigator routes in diagnostics ROUTE_PATTERNS and renders all lifecycle states & provenance', async () => {
    expect(ROUTE_PATTERNS).toContain('/disability-grievance-navigator');
    expect(ROUTE_PATTERNS).toContain('/services/disability-grievance-navigator');

    await renderPage();

    expect(container.textContent).toContain(
      'Disability Grievance Redressal Officer & Commissioner Navigator'
    );
    expect(container.textContent).toContain('Active');
    expect(container.textContent).toContain('Expired');
    expect(container.textContent).toContain('Paused');
    expect(container.textContent).toContain('Unavailable');
    expect(container.textContent).toContain('Awaiting verification');
    expect(container.textContent).toContain('Stale source');
    expect(container.textContent).toContain('Issuing authority:');
    expect(container.textContent).toContain('Last verified:');
    expect(container.textContent).toContain('(opens in a new tab)');
    expect(container.textContent).toContain('Accessibility Complaint Follow-Up & Escalation Tracker');
  });

  it('validates channel finder inputs and filters offices by state jurisdiction', async () => {
    await renderPage();

    const finderScope = container.querySelector('#dgn-finder-scope');
    await setInputValue(finderScope, 'state_government');

    const finderState = container.querySelector('#dgn-finder-state');
    const stateErr = container.querySelector('#dgn-finder-state-error');
    expect(stateErr).not.toBeNull();
    expect(stateErr.getAttribute('role')).toBe('alert');
    expect(finderState.getAttribute('aria-invalid')).toBe('true');

    await setInputValue(finderState, 'Delhi');
    expect(container.querySelector('#dgn-finder-state-error')).toBeNull();
    expect(container.querySelector('#dgn-pathway-finder').textContent).toContain(
      'Office of the State Commissioner for Persons with Disabilities, GNCT of Delhi'
    );

    const filterState = container.querySelector('#dgn-state');
    await setInputValue(filterState, 'Maharashtra');
    expect(container.querySelector('[data-testid="grievance-card-scpd-maharashtra"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="grievance-card-scpd-delhi"]')).toBeNull();
  });

  it('builds a neutral complaint summary without outcome guarantees and enforces PII guards', async () => {
    await renderPage();

    const subjectInput = container.querySelector('#dgn-builder-subject');
    const factsInput = container.querySelector('#dgn-builder-facts');
    const generateBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Generate neutral summary')
    );

    await setInputValue(subjectInput, 'Exam centre ground floor access');
    await setInputValue(factsInput, 'Email reply from abc@example.com was ignored');
    await act(async () => {
      generateBtn.click();
    });
    expect(container.textContent).toContain('Remove Aadhaar, PAN, UDID numbers');
    expect(container.querySelector('[data-testid="neutral-summary-output"]')).toBeNull();

    await setInputValue(
      factsInput,
      'Exam centre allotted third floor without lift despite written request.'
    );
    await act(async () => {
      generateBtn.click();
    });

    const output = container.querySelector('[data-testid="neutral-summary-output"]');
    expect(output).not.toBeNull();
    expect(output.textContent).toContain('NEUTRAL DISABILITY GRIEVANCE SUMMARY DRAFT');
    expect(output.textContent).toContain('Informational guidance only — not legal advice');
  });

  it('enforces PII privacy boundary in search, share link, consent-gated notes, export, and delete-all', async () => {
    await renderPage();

    const searchInput = container.querySelector('#dgn-search');
    await setInputValue(searchInput, '9876543210');
    expect(container.textContent).toContain('Sensitive text was blocked');
    expect(searchInput.value).toBe('');

    const consentCheckbox = container.querySelector('#dgn-privacy-controls input[type="checkbox"]');
    await act(async () => {
      consentCheckbox.click();
    });
    expect(container.textContent).toContain('Local browser storage consent enabled');

    const card = container.querySelector('[data-testid="grievance-card-ccpd-central-channel"]');
    const noteToggle = Array.from(card.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Private follow-up note')
    );
    await act(async () => {
      noteToggle.click();
    });
    expect(noteToggle.getAttribute('aria-expanded')).toBe('true');

    const noteTextarea = container.querySelector('#dgn-note-text-ccpd-central-channel');
    await setInputValue(noteTextarea, 'My UDID DL0123456789012345');
    const saveNoteBtn = Array.from(card.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save private note')
    );
    await act(async () => {
      saveNoteBtn.click();
    });
    expect(card.textContent).toContain('Do not enter Aadhaar, PAN, UDID numbers');

    await setInputValue(noteTextarea, 'Verify CCPD online cause list next week');
    await act(async () => {
      saveNoteBtn.click();
    });
    expect(container.textContent).toContain('Private follow-up note saved locally');

    const shareBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Copy safe filter link')
    );
    await act(async () => {
      shareBtn.click();
    });
    expect(container.textContent).toContain('private follow-up notes');

    const exportBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Export saved notes & draft (JSON)')
    );
    await act(async () => {
      exportBtn.click();
    });
    expect(container.textContent).toContain('Local notes and draft metadata exported as JSON');

    const deleteAllBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Delete all local data & withdraw consent')
    );
    await act(async () => {
      deleteAllBtn.click();
    });
    expect(container.textContent).toContain('All locally stored notes and drafts deleted');
  });

  it('renders loading, service-unavailable with retry recovery, empty, offline, plain-language, and language fallback states', async () => {
    await renderPage({ initialDirectoryState: 'loading' });
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.textContent).toContain('Loading disability grievance directory');

    await act(async () => root.unmount());
    container.remove();

    const loadOffices = vi.fn().mockResolvedValueOnce(DISABILITY_GRIEVANCE_OFFICES);
    await renderPage({ initialDirectoryState: 'error', loadOffices });
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.textContent).toContain('Directory service temporarily unavailable');
    expect(container.textContent).toContain('CCPD Online Case Management Portal');

    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry loading directory')
    );
    await act(async () => {
      retryBtn.click();
    });
    expect(loadOffices).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-testid="grievance-card-ccpd-central-channel"]')).not.toBeNull();

    await act(async () => root.unmount());
    container.remove();

    await renderPage({ offlineOverride: true }, '/disability-grievance-navigator?q=nonexistenttermxyz');
    expect(container.textContent).toContain('Offline mode:');
    expect(container.textContent).toContain('No matching grievance offices in this filtered view');

    await act(async () => root.unmount());
    container.remove();

    localStorage.setItem(LANGUAGE_KEY, 'ta');
    await renderPage();
    expect(container.textContent).toContain('Only interface labels are translated');
    expect(container.textContent).toContain(
      'Shown in English (official translation unavailable in selected language).'
    );
  });
});
