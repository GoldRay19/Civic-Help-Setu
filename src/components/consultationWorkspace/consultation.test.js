import { expect, it } from 'vitest';
import { addDraftRevision, addRevision, changes, mergeDrafts, notices, parseNotice, safeEvidenceUrl } from './consultation';

it('keeps revised deadlines separate from the original', () => {
  const first = notices[0];
  const next = parseNotice({ ...first, version: '2026-06-20', type: 'Extension', deadline: '2026-07-20', reviewed: true });
  expect(next.reviewed).toBe(false);
  expect(changes(first, next).map(d => d.field)).toContain('deadline');
  expect(addRevision(notices, next)).toHaveLength(2);
  expect(() => addRevision(notices, first)).toThrow();
  expect(parseNotice({ ...first, url: 'https://example.com' })).toBeNull();
  expect(parseNotice({ ...first, deadline: '2026-02-31' })).toBeNull();
});

it('merges attributed drafts without duplicating or accepting unknown source anchors', () => {
  const anchor = notices[0].url + '#page=1';
  const history = addDraftRevision([], 'Reader', 'Please clarify the proposal.', [], anchor);
  expect(mergeDrafts(history, history, notices)).toHaveLength(1);
  expect(() => mergeDrafts([], [{ ...history[0], anchor: 'https://example.com' }], notices)).toThrow();
  expect(safeEvidenceUrl('javascript:alert(1)')).toBe('');
});
