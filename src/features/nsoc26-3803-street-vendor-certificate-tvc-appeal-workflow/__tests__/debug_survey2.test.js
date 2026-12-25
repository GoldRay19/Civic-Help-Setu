// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { buildMaskedExportPayload } from '../caseEngine.js';

describe('Survey debug 2', () => {
  it('test surveyId masking', () => {
    const payload = buildMaskedExportPayload({
      ...require('../caseEngine.js').createEmptyRecord(),
      surveyId: 'SRV-2026-001',
    });
    const { caseRecord, maskedFields } = payload;
    console.log('caseRecord.surveyId:', caseRecord.surveyId);
    console.log('maskedFields:', maskedFields);
    expect(caseRecord.surveyId).toContain('SRV');
  });
});
