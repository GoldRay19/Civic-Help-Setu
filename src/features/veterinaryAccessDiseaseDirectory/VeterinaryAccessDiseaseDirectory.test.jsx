// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import VeterinaryAccessDiseaseDirectory from './VeterinaryAccessDiseaseDirectory.jsx';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('VeterinaryAccessDiseaseDirectory UI (#7817)', () => {
  it('renders verified directory with strict availability confirmation and excludes demo closures by default', () => {
    render(<VeterinaryAccessDiseaseDirectory />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Veterinary Hospital Access & Livestock Disease Reporting Directory',
    );
    // Confirmed facility shows published hours
    const tisHazari = screen.getByTestId('record-rec-delhi-tis-hazari');
    expect(tisHazari.textContent).toContain('Confirmed service hours');
    // Unconfirmed listing suppresses live hours
    const ghitorni = screen.getByTestId('record-rec-delhi-ghitorni');
    expect(ghitorni.textContent).toContain('Service hours not shown');
    // Illustrative closed facilities hidden by default
    expect(screen.queryByTestId('record-demo-temp-closed-dispensary')).toBeNull();
  });

  it('shows closed facilities with closure banner, suppresses hours, and redirects when illustrative toggle is enabled', () => {
    render(<VeterinaryAccessDiseaseDirectory />);

    fireEvent.click(screen.getByLabelText(/Preview illustrative closed-facility examples/i));

    const tempClosed = screen.getByTestId('record-demo-temp-closed-dispensary');
    expect(tempClosed.textContent).toContain('Temporarily closed');
    expect(tempClosed.textContent).not.toContain('Should NEVER display');
    expect(tempClosed.textContent).toContain('Government Veterinary Hospital, Zorawar Singh Marg');

    const permClosed = screen.getByTestId('record-demo-perm-closed-clinic');
    expect(permClosed.textContent).toContain('Permanently closed');
    expect(permClosed.textContent).not.toContain('Should NEVER display');
    expect(permClosed.textContent).toContain('Kerala Mobile Veterinary Units');
  });

  it('filters by district and surfaces overlapping jurisdiction warnings', () => {
    render(<VeterinaryAccessDiseaseDirectory />);

    fireEvent.change(screen.getByLabelText('District'), { target: { value: 'kollam' } });

    expect(screen.getByLabelText('Overlapping jurisdiction detected')).toBeTruthy();
    expect(screen.getByTestId('record-rec-kerala-kollam-roster-2020')).toBeTruthy();
    expect(screen.getByTestId('record-rec-kollam-akashvani-report')).toBeTruthy();
    expect(screen.getByTestId('record-rec-kerala-mvu-1962')).toBeTruthy();
    expect(screen.queryByTestId('record-rec-delhi-tis-hazari')).toBeNull();

    // Switching to Kottayam also surfaces the multi-district archived notice overlap
    fireEvent.change(screen.getByLabelText('District'), { target: { value: 'kottayam' } });
    expect(screen.getByTestId('record-rec-kerala-pib-archive-2021').textContent).toContain(
      'Overlapping multi-district coverage',
    );
  });

  it('separates emergency disease reporting from routine appointments and supports keyboard tabs', () => {
    render(<VeterinaryAccessDiseaseDirectory />);

    const emergencyTab = screen.getByRole('tab', { name: /Emergency Disease Reporting/i });
    const routineTab = screen.getByRole('tab', { name: /Routine Appointments & Vaccination/i });

    fireEvent.click(emergencyTab);
    expect(screen.getByTestId('record-rec-surguja-ai-channel')).toBeTruthy();
    expect(screen.queryByTestId('record-rec-delhi-ghitorni')).toBeNull();

    // ArrowRight moves focus & selection to Routine tab
    fireEvent.keyDown(emergencyTab, { key: 'ArrowRight' });
    expect(routineTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Foot and Mouth Disease (FMD)')).toBeTruthy();
    expect(screen.getByTestId('record-rec-delhi-ghitorni')).toBeTruthy();
    expect(screen.queryByTestId('record-rec-surguja-ai-channel')).toBeNull();
  });

  it('switches multilingual UI terminology and searches the multilingual glossary', () => {
    render(<VeterinaryAccessDiseaseDirectory />);

    fireEvent.change(screen.getByLabelText(/Language \/ terminology/i), {
      target: { value: 'hi' },
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'पशु चिकित्सालय पहुँच एवं पशुधन रोग रिपोर्टिंग निर्देशिका',
    );

    fireEvent.click(screen.getByRole('tab', { name: /ऑफ़लाइन संपर्क और शब्दावली/i }));
    fireEvent.change(screen.getByLabelText('Filter multilingual terms'), {
      target: { value: 'പക്ഷിപ്പനി' },
    });
    expect(screen.getByText('Avian Influenza (Bird Flu)')).toBeTruthy();
    expect(screen.queryByText('Bovine Brucellosis')).toBeNull();
  });

  it('saves and clears offline contact snapshot in localStorage', () => {
    render(<VeterinaryAccessDiseaseDirectory />);

    fireEvent.click(screen.getByRole('tab', { name: /Offline Contacts & Terminology/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save offline snapshot/i }));

    expect(screen.getByRole('status').textContent).toMatch(/Offline contact snapshot saved/i);
    expect(window.localStorage.getItem('civic_help_setu_vet_offline_snapshot_v1')).toContain(
      '1962',
    );

    fireEvent.click(screen.getByRole('button', { name: /Clear saved cache/i }));
    expect(window.localStorage.getItem('civic_help_setu_vet_offline_snapshot_v1')).toBeNull();
  });
});
