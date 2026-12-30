// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import SchoolBuildingDamageGuide from './SchoolBuildingDamageGuide.jsx';
import {
  CONCERN_CATEGORIES,
  buildFollowUpNote,
  detectPossiblePersonalInfo,
  resolveAuthorityPathway,
} from './guideData.js';
import {
  SOURCES_META,
  getAllMaintainableSources,
  isSafeOfficialUrl,
} from './sources.js';
import routeDefs from '../../learn/routes/government-school-building-damage-reporting-guide.js';

const ROUTES_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../learn/routes');

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderGuide() {
  return render(
    <MemoryRouter>
      <SchoolBuildingDamageGuide />
    </MemoryRouter>
  );
}

describe('SchoolBuildingDamageGuide (#8352)', () => {
  it('presents the 5-step reporting pathway and urgent vs routine guidance', () => {
    renderGuide();

    expect(screen.getByRole('heading', { name: /5-Step Reporting Pathway/i })).toBeTruthy();
    expect(screen.getByText(/Check immediate safety/i)).toBeTruthy();
    expect(screen.getByText(/Get receipt & follow up/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Urgent Safety Concern/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Routine Maintenance Request/i })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toMatch(/112.*108.*1098/);
  });

  it('covers required concern categories and lets users classify urgency clearly', async () => {
    const user = userEvent.setup();
    renderGuide();

    expect(CONCERN_CATEGORIES.map((c) => c.id)).toEqual(
      expect.arrayContaining([
        'classroom-roof',
        'unsafe-doors',
        'broken-toilets',
        'water-leakage',
        'inaccessible-entrances',
      ])
    );

    await user.click(screen.getByRole('button', { name: /Inaccessible entrances & ramps/i }));
    expect(screen.getByText(/no student medical or disability records needed/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Yes — treat as Urgent Safety/i }));
    expect(screen.getByDisplayValue(/Urgent safety priority/i)).toBeTruthy();
  });

  it('routes to the likely school-management and local education authority channel', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'MH');
    await user.selectOptions(screen.getByLabelText(/School Area Type/i), 'urban');
    expect(screen.getByText(/Municipal Corporation \/ Ward Education Wing/i)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Aaple Sarkar Grievance Redressal Portal/i }).getAttribute('href')
    ).toBe('https://grievances.maharashtra.gov.in/en/');

    await user.selectOptions(
      screen.getByLabelText(/School Management Type/i),
      'central-govt'
    );
    expect(screen.getByText(/Regional Office \(KVS \/ NVS\)/i)).toBeTruthy();
    expect(
      resolveAuthorityPathway({ stateCode: 'UP', areaType: 'rural', schoolType: 'state-govt' }).links[0].url
    ).toBe('https://jansunwai.up.nic.in/');
  });

  it('keeps the evidence checklist free of unnecessary personal info with safe photo rules', async () => {
    const user = userEvent.setup();
    renderGuide();

    expect(screen.getByText(/No personal info required/i)).toBeTruthy();
    expect(screen.getByText(/Do NOT photograph children, parents, or teachers’ faces/i)).toBeTruthy();
    expect(screen.getByText(/Ready: 0\/7 \(0%\)/i)).toBeTruthy();

    await user.click(
      screen.getByLabelText(/Confirmed no Aadhaar, birth certificate, student roll number/i)
    );
    expect(screen.getByText(/Ready: 1\/7 \(14%\)/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Reset Checklist/i }));
    expect(screen.getByText(/Ready: 0\/7 \(0%\)/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/Building \/ Block \/ Room Label/i), '9876543210');
    expect(screen.getByText(/Privacy check: This note appears to contain/i)).toBeTruthy();
    expect(detectPossiblePersonalInfo('Room 4 East Wing')).toBe(false);
    expect(detectPossiblePersonalInfo('test@example.com')).toBe(true);
  });

  it('supports acknowledgement guidance, no-response follow-up note builder, and multilingual toggle', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.selectOptions(screen.getByLabelText(/Message Stage/i), 'reminder');
    await user.type(screen.getByLabelText(/Existing Receipt \/ Reference No/i), 'DDE-2026-0412');
    const preview = screen.getByLabelText(/Copy-ready message preview/i);
    expect(preview.value).toMatch(/Follow-up on earlier school building repair report/i);
    expect(preview.value).toMatch(/DDE-2026-0412/);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    await user.click(screen.getByRole('button', { name: /Copy Note/i }));
    expect(writeText).toHaveBeenCalledWith(preview.value);
    expect(screen.getByText(/Copied the plain-language note/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /हिन्दी \(Hindi\)/i }));
    expect(screen.getByRole('heading', { name: /5-चरणीय रिपोर्टिंग मार्ग/i })).toBeTruthy();
    expect(buildFollowUpNote({ lang: 'hi', stageId: 'escalate' })).toMatch(/अनसुलझी/);
  });

  it('renders maintainable verified HTTPS government sources with review metadata', () => {
    renderGuide();

    const sources = getAllMaintainableSources();
    expect(sources.length).toBeGreaterThanOrEqual(10);
    for (const source of sources) {
      expect(isSafeOfficialUrl(source.url)).toBe(true);
      expect(source.lastChecked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(isSafeOfficialUrl('http://example.com')).toBe(false);
    expect(isSafeOfficialUrl('https://evil.example.org/school')).toBe(false);
    expect(SOURCES_META.issueNumber).toBe(8352);
    expect(screen.getByText(/Maintainer Note:/i)).toBeTruthy();
  });

  it('renders cleanly via SSR and registers a unique slash-free learn route', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolBuildingDamageGuide />
      </MemoryRouter>
    );
    expect(html).toContain('Government School Building Damage Reporting');
    expect(routeDefs).toHaveLength(1);
    const targetPath = routeDefs[0].path;
    expect(targetPath).not.toContain('/');

    let matches = 0;
    const escapedPath = targetPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pathPattern = new RegExp(`path\\s*:\\s*['"\`]${escapedPath}['"\`]`, 'g');
    for (const file of readdirSync(ROUTES_DIR)) {
      if (!file.endsWith('.js')) continue;
      const content = readFileSync(join(ROUTES_DIR, file), 'utf8');
      const fileMatches = content.match(pathPattern);
      if (fileMatches) matches += fileMatches.length;
    }
    expect(matches).toBe(1);
  });
});
