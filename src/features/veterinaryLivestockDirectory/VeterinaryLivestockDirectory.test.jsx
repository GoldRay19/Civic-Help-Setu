// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import VeterinaryLivestockDirectory from './VeterinaryLivestockDirectory.jsx';

afterEach(cleanup);

function renderDirectory() {
  return render(
    <MemoryRouter>
      <VeterinaryLivestockDirectory />
    </MemoryRouter>,
  );
}

describe('VeterinaryLivestockDirectory UI (#7817)', () => {
  it('separates emergency disease reporting from routine appointment guidance and segregates broadcaster/archive layers', async () => {
    const user = userEvent.setup();
    renderDirectory();

    // Emergency tab is active by default
    expect(
      screen.getByText(/Emergency Animal-Health & Disease Reporting/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/Public Broadcaster Reports \(Awareness Only/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/Archived Historical Government Releases/i),
    ).toBeTruthy();
    expect(
      screen.queryByText(/Health & Vaccination Certificate Preparation/i),
    ).toBeNull();

    // Switch to routine tab
    await user.click(screen.getByRole('tab', { name: /Routine Appointment Guidance/i }));
    expect(
      screen.getByText(/Routine Appointment, OPD & Certificate Guidance/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/Health & Vaccination Certificate Preparation/i),
    ).toBeTruthy();
    expect(
      screen.queryByText(/Kollam · Chadayamangalam — Avian Influenza Broadcast Report/i),
    ).toBeNull();
  });

  it('shows closed-facility alerts with fallbacks, excludes closed records from confirmed filter, and displays overlapping jurisdiction routing', async () => {
    const user = userEvent.setup();
    renderDirectory();

    // Select Pune demo district (has 3 closed/superseded + 1 active + overlapping jurisdiction)
    await user.selectOptions(screen.getByLabelText(/^District$/i), 'pune_demo');

    // Overlapping jurisdiction alert appears immediately
    const overlapSection = screen.getByLabelText(/Overlapping Jurisdiction Detected/i);
    expect(within(overlapSection).getAllByText(/Zilla Parishad/i).length).toBeGreaterThanOrEqual(1);
    expect(within(overlapSection).getByText(/State Commissionerate/i)).toBeTruthy();
    expect(within(overlapSection).getByText(/Municipal Veterinary Cell/i)).toBeTruthy();

    // Switch to Facilities tab
    await user.click(screen.getByRole('tab', { name: /Facilities & Mobile Units/i }));
    expect(screen.getAllByText(/Facility Closed — Service Unavailable/i).length).toBe(3);
    expect(screen.getAllByText(/Availability withheld|Facility Closed/i).length).toBeGreaterThan(0);

    // Filter to Officially Confirmed Only -> closed facilities MUST disappear
    await user.selectOptions(
      screen.getByLabelText(/Availability Status/i),
      'confirmed_only',
    );
    expect(screen.queryByText(/Temporarily Closed — Demo/i)).toBeNull();
    expect(screen.queryByText(/Superseded — Demo/i)).toBeNull();
    expect(screen.queryByText(/Permanently Closed — Demo/i)).toBeNull();
    expect(screen.getByText(/Confirmed Active — Demo/i)).toBeTruthy();

    // Reset filters returns empty state handling cleanly when searching nonexistent term
    await user.type(screen.getByLabelText(/Search facility/i), 'zzznonexistent');
    expect(screen.getByText(/No matching veterinary records/i)).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: /Reset filters/i })[0]);
    expect(screen.getAllByText(/Tis Hazari/i).length).toBeGreaterThanOrEqual(2);
  });

  it('supports multilingual terminology switching (English, Hindi, Marathi), vaccination info, offline contacts, and glossary search', async () => {
    const user = userEvent.setup();
    renderDirectory();

    await user.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByRole('heading', { name: /पशु चिकित्सालय पहुँच एवं पशुधन रोग रिपोर्टिंग निर्देशिका/i }),
    ).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'मराठी' }));
    expect(
      screen.getByRole('heading', { name: /पशुवैद्यकीय रुग्णालय प्रवेश व पशुधन रोग नोंदणी निर्देशिका/i }),
    ).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'English' }));

    // Vaccination tab
    await user.click(screen.getByRole('tab', { name: /Public Vaccination Info/i }));
    expect(screen.getByText(/Foot and Mouth Disease \(FMD\)/i)).toBeTruthy();
    expect(screen.getByText(/Bovine Brucellosis/i)).toBeTruthy();

    // Offline contacts tab
    await user.click(screen.getByRole('tab', { name: /Offline Contacts/i }));
    expect(screen.getByText(/Offline-Ready Institutional Contacts/i)).toBeTruthy();
    expect(screen.getAllByText('1962').length).toBeGreaterThan(0);

    // Glossary tab
    await user.click(screen.getByRole('tab', { name: /Multilingual Glossary/i }));
    await user.type(screen.getByLabelText(/Filter glossary terms/i), 'Brucellosis');
    expect(screen.getByText(/बोवाइन ब्रुसेलोसिस/i)).toBeTruthy();
    expect(screen.getAllByText(/ब्रुसेलोसिस/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/Classical Swine Fever/i)).toBeNull();
  });
});
