// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HostelFacilityComplaintAssistant from './HostelFacilityComplaintAssistant.jsx';
import { ASSISTANT_META, CONCERN_CATEGORIES, OFFICIAL_SOURCES } from './catalog.js';
import { buildSafeDraft, getGuidance, isSafeHttpsUrl } from './assistant.js';
import routeDefs from '../../learn/routes/government-hostel-essential-facility-complaint-assistant.js';

afterEach(() => {
  cleanup();
});

function renderAssistant() {
  return render(
    <MemoryRouter>
      <HostelFacilityComplaintAssistant />
    </MemoryRouter>
  );
}

describe('HostelFacilityComplaintAssistant (#8354)', () => {
  it('covers all six required concern categories and updates the reporting checklist on selection', async () => {
    const user = userEvent.setup();
    renderAssistant();

    const expectedLabels = [
      'Drinking water',
      'Sanitation',
      'Electricity',
      'Accessibility',
      'Room maintenance',
      'Basic safety',
    ];
    expect(CONCERN_CATEGORIES.map((c) => c.label)).toEqual(expectedLabels);

    // Default category checklist is shown
    expect(screen.getByRole('heading', { name: /Drinking water reporting checklist/i })).toBeTruthy();

    // Selecting Electricity updates checklist and progress
    await user.click(screen.getByRole('button', { name: /Electricity/i }));
    expect(screen.getByRole('heading', { name: /Electricity reporting checklist/i })).toBeTruthy();
    expect(screen.getByText(/Safe distance observed/i)).toBeTruthy();

    // Checking an item updates checklist progress counter
    const checkbox = screen.getByLabelText(/Exact common area or floor corridor hazard described/i);
    await user.click(checkbox);
    expect(screen.getByText(/1\/5 ready \(20%\)/i)).toBeTruthy();

    // Selecting Accessibility shows barrier-without-medical-records guidance
    await user.click(screen.getByRole('button', { name: /Accessibility/i }));
    expect(screen.getByRole('heading', { name: /Accessibility reporting checklist/i })).toBeTruthy();
    expect(screen.getByText(/without exposing disability or medical records/i)).toBeTruthy();
  });

  it('explains the first contact, next escalation step, and district/state channel', async () => {
    const user = userEvent.setup();
    renderAssistant();

    expect(screen.getByText('First contact')).toBeTruthy();
    expect(screen.getByText('Next escalation step')).toBeTruthy();
    expect(screen.getByText('District / department level')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/Hostel administration type/i), 'welfare-sc-st-obc');
    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'maharashtra');

    expect(screen.getByText(/District Social Welfare Officer \(DSWO\)/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Aaple Sarkar Grievance Portal/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Acknowledgement, follow-up and escalation steps/i })).toBeTruthy();
  });

  it('avoids collecting private student/identity fields and redacts sensitive text in drafts', async () => {
    const user = userEvent.setup();
    const { container } = renderAssistant();

    // No file upload inputs or identity/credential form labels
    expect(container.querySelector('input[type="file"]')).toBeNull();
    const formLabels = Array.from(container.querySelectorAll('label'))
      .map((el) => el.textContent || '')
      .join(' ');
    expect(formLabels).not.toMatch(/\b(Aadhaar|PAN|OTP|password|bank account|UPI|student name|roll number|phone number)\b/i);

    await user.type(
      screen.getByLabelText(/Shared area or floor/i),
      'Floor 2 Room 204 near east washroom'
    );
    await user.type(
      screen.getByLabelText(/Factual description/i),
      'Tap broken since Monday. Roll No 2026CS19 contact test@example.com 9876543210.'
    );
    await user.click(screen.getByRole('button', { name: /Prepare note/i }));

    const status = screen.getByRole('status');
    expect(status.textContent).toMatch(/automatically redacted/i);
    expect(container.querySelector('pre')?.textContent).not.toContain('2026CS19');
    expect(container.querySelector('pre')?.textContent).not.toContain('test@example.com');
    expect(container.querySelector('pre')?.textContent).not.toContain('9876543210');
    expect(container.querySelector('pre')?.textContent).not.toContain('Room 204');
  });

  it('includes source attribution, HTTPS official links, and a clear last-reviewed field', () => {
    renderAssistant();

    const reviewedBadges = screen.getAllByText(new RegExp(`Last reviewed: ${ASSISTANT_META.lastReviewed}`));
    expect(reviewedBadges.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByTestId('last-reviewed').textContent).toContain('2026-12-30');
    expect(OFFICIAL_SOURCES.every((src) => isSafeHttpsUrl(src.url))).toBe(true);

    const links = screen.getAllByRole('link').filter((link) => link.getAttribute('target') === '_blank');
    expect(links.length).toBeGreaterThanOrEqual(3);
    links.forEach((link) => {
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(isSafeHttpsUrl(link.getAttribute('href'))).toBe(true);
    });
  });

  it('renders cleanly in SSR and registers a valid /learn route', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HostelFacilityComplaintAssistant />
      </MemoryRouter>
    );
    expect(html).toContain(ASSISTANT_META.title);
    expect(html).toContain(`Last reviewed: ${ASSISTANT_META.lastReviewed}`);
    expect(html).toContain('112');

    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('government-hostel-essential-facility-complaint-assistant');
    expect(typeof routeDefs[0].load).toBe('function');

    const { category, hostelType, stateChannel } = getGuidance({
      categoryId: 'sanitation',
      hostelTypeId: 'girls-working-women',
      stateId: 'karnataka',
    });
    const draft = buildSafeDraft({
      category,
      hostelType,
      stateChannel,
      sharedArea: 'Block B washroom',
      summary: 'Drains blocked for 3 days.',
    });
    expect(draft.draft).toContain('Sanitation');
    expect(draft.draft).toContain('IPGRS (Janaspandana)');
    expect(draft.redactedCategories).toEqual([]);
  });
});
