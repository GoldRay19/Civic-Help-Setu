import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EcPublicHearingNoticeCommentPrep from './EcPublicHearingNoticeCommentPrep.jsx';

describe('EcPublicHearingNoticeCommentPrep SSR safety', () => {
  it('renders cleanly to static markup with a single h1 and non-government disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/ec-public-hearing-notice-comment-prep']}>
        <EcPublicHearingNoticeCommentPrep />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Environmental Clearance Public Hearing Notice and Comment Preparation');
    expect(html).toContain('Not a Government Service or Legal Determination');
    expect(html).toContain('https://mpcb.gov.in/');
  });
});
