import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../context/AuthContext';
import CivicGrievanceRedactionAssistant from './CivicGrievanceRedactionAssistant';

function renderPage() {
  return renderToStaticMarkup(
    <AuthProvider>
      <CivicGrievanceRedactionAssistant />
    </AuthProvider>
  );
}

describe('CivicGrievanceRedactionAssistant page', () => {
  it('renders the local-only privacy notice and the six-stage workflow', () => {
    const html = renderPage();
    expect(html).toContain('Civic Grievance Redaction Assistant');
    expect(html).toContain('local, deterministic text scanner');
    expect(html).toContain('Paste or import grievance text');
    expect(html).toContain('Review detected identifiers');
    expect(html).toContain('Inspect the complete redacted text');
    expect(html).toContain('Portal and source registry');
    expect(html).toContain('Submit for review and approval');
    expect(html).toContain('Second scan and export');
  });

  it('restricts the import control to plain-text files', () => {
    const html = renderPage();
    expect(html).toContain('accept=".txt,text/plain"');
    expect(html).not.toContain('accept=".pdf');
  });

  it('does not expose administrator approval controls to a guest', () => {
    const html = renderPage();
    expect(html).not.toContain('Administrator review');
    expect(html).toContain('Create review draft');
  });

  it('registers the feature route and global Explore navigation', () => {
    const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');
    const navbar = readFileSync(new URL('../../components/Navbar.jsx', import.meta.url), 'utf8');
    expect(app).toContain('<Route path="/civic-grievance-redaction-assistant" element={<CivicGrievanceRedactionAssistant />} />');
    expect(navbar).toContain("to: '/civic-grievance-redaction-assistant'");
  });

  it('registers an admin-only review permission in the central access-control registry', () => {
    const accessControl = readFileSync(new URL('../../services/accessControl.js', import.meta.url), 'utf8');
    expect(accessControl).toContain("'grievanceRedaction.review': { roles: ['admin']");
  });
});
