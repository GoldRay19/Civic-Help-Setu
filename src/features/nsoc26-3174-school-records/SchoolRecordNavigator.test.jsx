import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SchoolRecordNavigator from './SchoolRecordNavigator';

describe('SchoolRecordNavigator page', () => {
  it('renders the four distinct transfer and correction pathways', () => {
    const html = renderToStaticMarkup(<SchoolRecordNavigator />);
    expect(html).toContain('Transfer Certificate (TC) — first issue');
    expect(html).toContain('Duplicate Transfer Certificate');
    expect(html).toContain('Correction in school admission / student records');
    expect(html).toContain('Correction in board-issued certificate');
  });

  it('renders school, block / district and board authority profiles', () => {
    const html = renderToStaticMarkup(<SchoolRecordNavigator />);
    expect(html).toContain('Central Board of Secondary Education');
    expect(html).toContain('State / Union Territory School Education Department or Board');
    expect(html).toContain('Government school — school / block / district authority');
  });

  it('links to official CBSE admission and demographic correction sources', () => {
    const html = renderToStaticMarkup(<SchoolRecordNavigator />);
    expect(html).toContain('Streamlining demographic correction process');
    expect(html).toContain('CBSE — Admission and transfer');
    expect(html).toContain('cbse.gov.in');
  });

  it('includes distinct board spelling and date-of-birth correction branches', () => {
    const html = renderToStaticMarkup(<SchoolRecordNavigator />);
    expect(html).toContain('Spelling / typographical correction');
    expect(html).toContain('Date-of-birth typographical correction');
    expect(html).toContain('Substantive name / surname change');
  });

  it('provides a parent-held draft and follow-up chronology without child identity inputs', () => {
    const html = renderToStaticMarkup(<SchoolRecordNavigator />);
    expect(html).toContain('Draft the administrative request');
    expect(html).toContain('Maintain a private application chronology');
    expect(html).toContain('Export chronology');
    expect(html).not.toContain('Child name</label>');
    expect(html).not.toContain('Date of birth</label>');
    expect(html).not.toContain('Admission number</label>');
  });

  it('states that certificate images are not uploaded and records stay private', () => {
    const html = renderToStaticMarkup(<SchoolRecordNavigator />);
    expect(html).toContain('no certificate upload');
    expect(html).toContain('Do not enter a child');
  });

  it('registers the route and Explore navigation entry', () => {
    const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');
    const navbar = readFileSync(new URL('../../components/Navbar.jsx', import.meta.url), 'utf8');
    expect(app).toContain('<Route path="/school-record-navigator" element={<SchoolRecordNavigator />} />');
    expect(navbar).toContain("to: '/school-record-navigator'");
  });
});
