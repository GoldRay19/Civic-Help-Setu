// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DisasterReliefCampNavigator from './DisasterReliefCampNavigator.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <DisasterReliefCampNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('DisasterReliefCampNavigator UI', () => {
  it('renders scoped header, emergency separation, non-determination and privacy notices', () => {
    renderNavigator();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Disaster relief camp registration and entitlement status navigator/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/Emergency life-safety notice/i)).toBeTruthy();
    expect(screen.getByText(/No entitlement determination/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation with ArrowRight, End, and Home', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /Guidance & Authority/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const stagesTab = screen.getByRole('tab', { name: /Application Stages/i });
    expect(stagesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Application stages explained/i })).toBeTruthy();

    fireEvent.keyDown(stagesTab, { key: 'End' });
    const glossaryTab = screen.getByRole('tab', { name: /Glossary/i });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Plain-language glossary/i })).toBeTruthy();

    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows changed-rule warning for UP, overlapping scheme notice, and unavailable state for unmapped UT', () => {
    renderNavigator();

    fireEvent.change(screen.getByLabelText(/State \/ UT jurisdiction/i), {
      target: { value: 'uttar_pradesh' },
    });
    expect(screen.getByText(/Stale or changed rules detected/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Disaster compensation/i));
    fireEvent.click(screen.getByLabelText(/Insurance or separate sector scheme/i));
    expect(screen.getByText(/3 overlapping scheme notes detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Changed Rules & Overlaps/i }));
    expect(screen.getByText(/UP Relief Commissioner portal domain superseded/i)).toBeTruthy();
    expect(screen.getByText(/Government relief vs. insurance/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Guidance & Authority/i }));
    fireEvent.change(screen.getByLabelText(/State \/ UT jurisdiction/i), {
      target: { value: 'other_state_ut' },
    });
    expect(screen.getByText(/Official source unavailable here/i)).toBeTruthy();
    expect(screen.getByText(/No document requirement is confirmed/i)).toBeTruthy();
  });

  it('renders loading, empty, stale, error (with retry), and unavailable states', () => {
    renderNavigator();
    const stateSelect = screen.getByLabelText(/View state/i);

    fireEvent.change(stateSelect, { target: { value: 'loading' } });
    expect(screen.getByText(/Loading official guidance snapshot/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'empty' } });
    expect(screen.getByText(/No assistance pathway selected/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'stale' } });
    expect(screen.getByText(/Stale or changed rules detected/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'unavailable' } });
    expect(screen.getByText(/Official source unavailable here/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'error' } });
    expect(screen.getByText(/Could not load relief rule guidance/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /Select jurisdiction/i })).toBeTruthy();
  });

  it('supports empty source filter recovery and privacy redaction preview', () => {
    const { container } = renderNavigator();

    fireEvent.change(screen.getByLabelText(/Private checklist reminder/i), {
      target: { value: 'Check circular; accidental IFSC SBIN0001234' },
    });
    expect(screen.getByText(/Sensitive pattern detected/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Preview redacted summary/i }));
    const preview = container.querySelector('.drcn-pre');
    expect(preview).toBeTruthy();
    expect(preview.textContent).not.toContain('SBIN0001234');

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'nonexistent-portal-xyz' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/MHA Disaster Management Division/i)).toBeTruthy();
  });

  it('validates and generates an unsent redacted correction draft', () => {
    const { container } = renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Appeals & Corrections/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate unsent draft/i }));
    expect(screen.getByText(/Write a short factual note/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Optional official URL/i), {
      target: { value: 'https://ndma.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Factual update summary/i), {
      target: { value: 'Updated official circular posted; contact test@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate unsent draft/i }));
    expect(screen.getByText(/Unsent redacted draft ready/i)).toBeTruthy();
    const draftPre = container.querySelector('.drcn-pre');
    expect(draftPre).toBeTruthy();
    expect(draftPre.textContent).not.toContain('test@example.com');
  });
});
