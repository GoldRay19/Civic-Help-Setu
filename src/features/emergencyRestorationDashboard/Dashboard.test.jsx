/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Dashboard from './Dashboard.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('District Emergency Public Service Restoration Dashboard', () => {
  it('starts empty and does not invent live incidents or confirmed restoration claims', () => {
    render(<Dashboard />);
    expect(screen.getByRole('heading', { name: 'Public service restoration dashboard' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'No matching entries' })).toBeTruthy();
    expect(screen.getByText(/not a live emergency feed/i)).toBeTruthy();
    expect(screen.getByText(/entries stay in this browser and are marked unverified/i)).toBeTruthy();
  });

  it('exposes source pointers, accessible filtering, privacy notice, and low-bandwidth list/table alternatives', () => {
    render(<Dashboard />);
    expect(screen.getByRole('link', { name: /SACHET — National Disaster Alert Portal/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Integrated Government Online Directory/ })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: /Search by district, authority, source or incident ID/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download source bundle (JSON)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete local workspace' })).toBeTruthy();
    expect(screen.getByText(/No uploads or automatic submissions are performed/)).toBeTruthy();
  });

  it('saves a new notice version locally and preserves the prior version in its timeline', () => {
    render(<Dashboard />);
    fireEvent.change(screen.getByLabelText('State or Union Territory'), { target: { value: 'Karnataka' } });
    fireEvent.change(screen.getAllByLabelText('District', { selector: 'input' })[0], { target: { value: 'Mysuru' } });
    fireEvent.change(screen.getByLabelText('Non-identifying incident group ID'), { target: { value: 'event-a' } });
    fireEvent.change(screen.getByLabelText('Issuing authority or observation source'), { target: { value: 'District service office' } });
    fireEvent.change(screen.getByLabelText('Source title'), { target: { value: 'Service notice' } });
    fireEvent.change(screen.getByLabelText(/Source URL/), { target: { value: 'https://mysore.nic.in/notices/service' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save local unverified entry' }));
    expect(screen.getByText(/Source-linked entry saved locally as unverified/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Version history by jurisdiction and incident/ })).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem('civic-emergency-restoration-dashboard-v1'));
    expect(saved.records).toHaveLength(1);
    expect(saved.records[0].reviewState).toBe('unverified');

    fireEvent.change(screen.getByLabelText(/Notice series ID/), { target: { value: saved.records[0].seriesId } });
    fireEvent.change(screen.getByLabelText('Status as stated/reported'), { target: { value: 'limited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save local unverified entry' }));
    const updated = JSON.parse(localStorage.getItem('civic-emergency-restoration-dashboard-v1'));
    expect(updated.records).toHaveLength(2);
    expect(updated.records[0].status).toBe('disrupted');
    expect(updated.records[1].version).toBe(2);
    expect(updated.records[1].supersedesId).toBe(updated.records[0].id);
  });
});
