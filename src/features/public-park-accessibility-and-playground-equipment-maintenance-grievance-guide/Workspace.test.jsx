// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  AUTHORITY_REFERENCES,
  CATEGORIES,
  FEATURE,
  ISSUE_TOPICS,
  REPORTING_CHECKLIST,
} from './data.js';
import {
  buildReportSummary,
  filterChecklist,
  filterIssueTopics,
  findResponsibleAuthority,
  getChecklistProgress,
  isValidHttpsUrl,
  readDraft,
  validateFollowUpEntry,
} from './engine.js';
import Workspace from './Workspace.jsx';
import routeEntries from '../../learn/routes/public-park-accessibility-and-playground-equipment-maintenance-grievance-guide.js';

describe('park accessibility and maintenance guide helpers', () => {
  it('supports distinct accessibility, maintenance, and immediate hazard categories', () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([
      'accessibility',
      'maintenance',
      'immediate-hazards',
    ]);
    expect(filterIssueTopics(ISSUE_TOPICS, 'accessibility').length).toBeGreaterThanOrEqual(2);
    expect(filterIssueTopics(ISSUE_TOPICS, 'maintenance').length).toBeGreaterThanOrEqual(4);
    expect(filterIssueTopics(ISSUE_TOPICS, 'immediate-hazards').length).toBeGreaterThanOrEqual(2);
  });

  it('covers all six required park problem topics', () => {
    const titles = ISSUE_TOPICS.map((item) => item.title.toLowerCase()).join(' | ');
    expect(titles).toContain('play equipment');
    expect(titles).toContain('walking paths');
    expect(titles).toContain('ramps');
    expect(titles).toContain('inaccessible or locked toilets');
    expect(titles).toContain('poor or failed lighting');
    expect(titles).toContain('waste accumulation');
  });

  it('filters checklist items by category while retaining shared core checks', () => {
    const accessList = filterChecklist(REPORTING_CHECKLIST, 'accessibility');
    expect(accessList.some((item) => item.category === 'accessibility')).toBe(true);
    expect(accessList.some((item) => item.category === 'all')).toBe(true);
    expect(accessList.some((item) => item.category === 'immediate-hazards')).toBe(false);
  });

  it('maps park settings to the expected responsible authority', () => {
    expect(findResponsibleAuthority('rural-panchayat').primaryAuthority).toContain(
      'Gram Panchayat',
    );
    expect(findResponsibleAuthority('development-authority').primaryAuthority).toContain(
      'Development Authority',
    );
    expect(findResponsibleAuthority('unknown-setting').id).toBe('urban-municipal');
  });

  it('validates HTTPS URLs without embedded credentials', () => {
    expect(isValidHttpsUrl('https://112.gov.in/')).toBe(true);
    expect(isValidHttpsUrl('http://example.gov.in')).toBe(false);
    expect(isValidHttpsUrl('https://user:pass@example.gov.in')).toBe(false);
    AUTHORITY_REFERENCES.forEach((ref) => {
      expect(isValidHttpsUrl(ref.url)).toBe(true);
      expect(ref.authority.trim().length).toBeGreaterThan(3);
      expect(ref.jurisdiction.trim().length).toBeGreaterThan(3);
    });
  });

  it('validates follow-up complaint reference fields', () => {
    expect(validateFollowUpEntry({}).valid).toBe(false);
    expect(
      validateFollowUpEntry({
        referenceId: 'ULB-2026-101',
        parkName: 'Central Park Gate 1',
        authority: 'Municipal Horticulture',
        submittedDate: '2026-12-28',
      }).valid,
    ).toBe(true);
    expect(
      validateFollowUpEntry({
        referenceId: 'ULB-2026-101',
        parkName: 'Central Park Gate 1',
        authority: 'Municipal Horticulture',
        submittedDate: 'not-a-date',
      }).valid,
    ).toBe(false);
  });

  it('recovers safely from corrupted localStorage drafts', () => {
    expect(readDraft({ getItem: () => '{bad-json' }, 'key')).toMatchObject({
      parkSettingId: 'urban-municipal',
      checked: [],
      followUps: [],
    });
  });

  it('computes checklist progress and builds a non-official summary with emergency info', () => {
    const progress = getChecklistProgress(REPORTING_CHECKLIST, ['loc-park-name', 'issue-category']);
    expect(progress.complete).toBe(2);
    const summary = buildReportSummary(FEATURE, REPORTING_CHECKLIST, {
      parkSettingId: 'rural-panchayat',
      parkLocation: 'Village Green, West Gate',
      checked: ['loc-park-name'],
      notes: 'Missing ramp at west gate.',
      followUps: [
        {
          referenceId: 'GP-44',
          parkName: 'Village Green',
          authority: 'Gram Panchayat',
          submittedDate: '2026-12-29',
          status: 'Open',
        },
      ],
    });
    expect(summary).toContain('Gram Panchayat');
    expect(summary).toContain('GP-44');
    expect(summary).toContain('112');
    expect(summary).toContain('not an official complaint submission');
  });

  it('exports a valid unique slash-free route entry', () => {
    expect(routeEntries).toHaveLength(1);
    expect(routeEntries[0].path).toBe(FEATURE.slug);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });
});

describe('park accessibility and maintenance guide UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders emergency guidance, all three distinct categories, and the six issue topics', () => {
    render(<Workspace />);
    expect(screen.getByRole('heading', { name: FEATURE.title })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Call 112 (Emergency)' }).getAttribute('href')).toBe(
      'tel:112',
    );
    expect(screen.getByRole('tab', { name: 'Accessibility' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Maintenance' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Immediate hazards' })).toBeTruthy();
    expect(screen.getByText('Missing or unsafe ramps')).toBeTruthy();
    expect(screen.getByText('Inaccessible or locked toilets')).toBeTruthy();
    expect(screen.getByText('Broken play equipment')).toBeTruthy();
    expect(screen.getByText('Damaged walking paths')).toBeTruthy();
    expect(screen.getByText('Poor or failed lighting')).toBeTruthy();
    expect(screen.getByText('Waste accumulation')).toBeTruthy();
  });

  it('filters issue cards when switching between Accessibility, Maintenance, and Immediate hazards', () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('tab', { name: 'Accessibility' }));
    expect(screen.getByText('Missing or unsafe ramps')).toBeTruthy();
    expect(screen.queryByText('Waste accumulation')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Immediate hazards' }));
    expect(screen.getByText('Exposed electrical wires or live poles')).toBeTruthy();
    expect(screen.queryByText('Broken play equipment')).toBeNull();
  });

  it('updates responsible authority based on park location type', () => {
    render(<Workspace />);
    fireEvent.change(screen.getByLabelText('Park name, ward, or city / village'), {
      target: { value: 'Model Town Park, Gate 3' },
    });
    fireEvent.change(screen.getByLabelText('Type of park location'), {
      target: { value: 'development-authority' },
    });
    expect(screen.getByText(/City Development Authority/)).toBeTruthy();
    expect(screen.getByText(/Model Town Park, Gate 3/)).toBeTruthy();
  });

  it('persists checklist selections and saved complaint references locally', () => {
    render(<Workspace />);
    const checkbox = screen.getByRole('checkbox', {
      name: /Write the park name, locality\/ward, city or village/,
    });
    fireEvent.click(checkbox);
    expect(screen.getByText('1 of 7 required items checked.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Complaint / ticket reference number'), {
      target: { value: 'MC-2026-991' },
    });
    fireEvent.change(screen.getByLabelText('Park name or gate landmark'), {
      target: { value: 'Rose Garden East Gate' },
    });
    fireEvent.change(screen.getByLabelText('Authority or department'), {
      target: { value: 'Municipal Horticulture' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save complaint reference' }));

    expect(screen.getByText('MC-2026-991')).toBeTruthy();
    const saved = JSON.parse(window.localStorage.getItem([FEATURE.slug, 'draft', 'v1'].join(':')));
    expect(saved.checked).toContain('loc-park-name');
    expect(saved.followUps).toHaveLength(1);
  });

  it('explains what information to retain and attributes every official portal safely', () => {
    render(<Workspace />);
    const retainHeading = screen.getByRole('heading', {
      name: 'What information to keep for follow-up',
    });
    expect(retainHeading).toBeTruthy();
    const retainBox = retainHeading.closest('div');
    expect(
      within(retainBox).getByText(/Complaint \/ ticket reference number/),
    ).toBeTruthy();

    const refSection = screen.getByRole('heading', {
      name: 'Attributed authorities and official portals',
    }).closest('section');
    const links = within(refSection).getAllByRole('link');
    expect(links).toHaveLength(AUTHORITY_REFERENCES.length);
    links.forEach((link) => {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    });
  });

  it('shows validation errors when saving an incomplete follow-up reference', () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: 'Save complaint reference' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(
      screen.getByText('Enter the complaint or ticket reference number.'),
    ).toBeTruthy();
  });
});
