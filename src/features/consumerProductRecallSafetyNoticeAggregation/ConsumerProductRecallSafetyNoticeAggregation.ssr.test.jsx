import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ConsumerProductRecallSafetyNoticeAggregation from './ConsumerProductRecallSafetyNoticeAggregation.jsx';

describe('ConsumerProductRecallSafetyNoticeAggregation SSR', () => {
  it('renders safely on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ConsumerProductRecallSafetyNoticeAggregation />
      </MemoryRouter>
    );
    expect(html).toContain('Consumer Product Recall');
    expect(html).toContain('Not a Government Portal');
    expect(html).toContain('cpr-main-workspace');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
