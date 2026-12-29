import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PublicOfficeQueueBoard from './PublicOfficeQueueBoard';

describe('local government office queue information board', () => {
  it('renders office and counter search with fictional sample data warning', () => {
    const html = renderToStaticMarkup(<PublicOfficeQueueBoard/>);
    expect(html).toContain('Local Government Office Queue and Token Information Board');
    expect(html).toContain('Sample District Citizen Service Office');
    expect(html).toContain('fictional placeholders');
    expect(html).toContain('Search office, locality or service');
  });

  it('does not invent waiting times or token positions without a live authority feed', () => {
    const html = renderToStaticMarkup(<PublicOfficeQueueBoard/>);
    expect(html).toContain('No live queue feed');
    expect(html).toContain('Waiting time and current token position are not available');
    expect(html).not.toContain('0 min');
  });

  it('shows office hours, appointment, accessibility and offline checklist preparation', () => {
    const html = renderToStaticMarkup(<PublicOfficeQueueBoard/>);
    expect(html).toContain('Office hours');
    expect(html).toContain('Appointment: Confirm with office');
    expect(html).toContain('Step-free entrance');
    expect(html).toContain('Prepare visit checklist');
    expect(html).toContain('No current official notice linked');
  });

  it('registers the board in the Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/office-queue-token-board.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'office-queue-token-board'");
    expect(registry).toContain("import('../../features/nsoc26-1109-office-queue-board/PublicOfficeQueueBoard.jsx')");
  });
});
