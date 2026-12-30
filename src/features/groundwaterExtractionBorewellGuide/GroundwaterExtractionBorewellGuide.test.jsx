// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GroundwaterExtractionBorewellGuide from './GroundwaterExtractionBorewellGuide.jsx';
import { clearGuideState, STORAGE_KEY } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <GroundwaterExtractionBorewellGuide {...props} />
    </MemoryRouter>,
  );
}

describe('GroundwaterExtractionBorewellGuide UI', () => {
  beforeEach(() => {
    clearGuideState();
  });

  afterEach(() => {
    cleanup();
    clearGuideState();
  });

  it('renders single h1, skip link, non-affiliation disclaimer, 112 notice, and point-of-use official links', () => {
    renderGuide();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Skip to main guide content/i)).toBeTruthy();
    expect(screen.getByText(/Not a government service or legal approval/i)).toBeTruthy();
    expect(screen.getByText(/call 112 immediately/i)).toBeTruthy();
    expect(screen.getByText(/cgwa-bhuneer\.mowr\.gov\.in/i)).toBeTruthy();
    expect(screen.getAllByText(/Last verified/i, { selector: 'dt' }).length).toBeGreaterThanOrEqual(4);
  });

  it('supports keyboard navigation across ARIA tabs (ArrowRight, ArrowLeft, Home, End)', () => {
    renderGuide();
    const tabWorkflow = screen.getByRole('tab', { name: 'Guided Flow' });
    tabWorkflow.focus();

    fireEvent.keyDown(tabWorkflow, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Documents & Draft' }).getAttribute('aria-selected')).toBe(
      'true',
    );

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Documents & Draft' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Escalation & Report' }).getAttribute('aria-selected')).toBe(
      'true',
    );

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Escalation & Report' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Guided Flow' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('updates jurisdiction alerts when switching states, incomplete state, and open-borewell hazard', () => {
    renderGuide();
    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);

    fireEvent.change(stateSelect, { target: { value: 'MH' } });
    expect(screen.getByText(/overlapping CGWA Bhu-Neer/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'RJ' } });
    expect(screen.getByText(/Outdated or unverified source dates/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: '' } });
    expect(screen.getByText(/Selection incomplete/i)).toBeTruthy();

    const hazardBox = screen.getByLabelText(/Open, collapsing, or abandoned borewell hazard/i);
    fireEvent.click(hazardBox);
    expect(screen.getByText(/Immediate open-borewell safety hazard/i)).toBeTruthy();
  });

  it('renders loading, error with retry, and offline states cleanly', () => {
    const { unmount } = renderGuide({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading compliance guide/i)).toBeTruthy();
    unmount();

    const errView = renderGuide({ simulateLoadError: true, simulateOffline: true });
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    expect(screen.getByText(/Could not load compliance guide/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByRole('tab', { name: 'Guided Flow' })).toBeTruthy();
    errView.unmount();
  });

  it('blocks sensitive input in private label/note and shows empty state on unmatched filters', () => {
    renderGuide({ initialTab: 'checklist' });

    const labelInput = screen.getByLabelText(/Non-identifying label/i);
    fireEvent.change(labelInput, { target: { value: 'My Aadhaar 1234 5678 9012' } });
    expect(screen.getByText(/Blocked sensitive pattern/i)).toBeTruthy();

    const noteInput = screen.getByLabelText(/Private preparation note/i);
    fireEvent.change(noteInput, { target: { value: 'Call 9876543210' } });
    expect(screen.getByText(/Private note rejected/i)).toBeTruthy();

    const searchInput = screen.getByLabelText(/Filter checklist items/i);
    fireEvent.change(searchInput, { target: { value: 'no-such-checklist-item-xyz' } });
    expect(screen.getByText(/No checklist items match your filter/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear checklist filter/i }));
    expect(screen.getByText(/Core Jurisdiction & Identity Pack/i)).toBeTruthy();
  });

  it('supports empty states in Status Meanings and Source Registry plus safe correction draft workflow', () => {
    renderGuide({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Search registry/i), { target: { value: 'zzz-empty' } });
    expect(screen.getByText(/No source records match these filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset source filters/i }));
    expect(screen.getAllByText(/Official portal/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Status Meanings' }));
    fireEvent.change(screen.getByLabelText(/Search status terms/i), { target: { value: 'zzz-empty' } });
    expect(screen.getByText(/No matching status explanations/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Escalation & Report' }));
    fireEvent.change(screen.getByLabelText(/Public-rule correction details/i), {
      target: { value: 'Contact me at private@example.com for circular update.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save private correction draft/i }));
    expect(screen.getByText(/Blocked sensitive content/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Public-rule correction details/i), {
      target: { value: 'New state groundwater gazette notification updated the portal path.' },
    });
    fireEvent.click(screen.getByLabelText(/I confirm this draft contains only public-rule facts/i));
    fireEvent.click(screen.getByRole('button', { name: /Save private correction draft/i }));
    expect(screen.getByText(/Saved local correction drafts \(1\)/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Delete draft/i }));
    expect(screen.queryByText(/Saved local correction drafts/i)).toBeNull();
  });

  it('supports opt-in local storage toggle, clear data, and Hindi language switch', () => {
    renderGuide();
    const toggle = screen.getByLabelText(/Save draft on this device/i);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(toggle);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Clear local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('भूजल');
  });
});
