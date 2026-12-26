// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { buildMaskedExportPayload } from '../caseEngine.js';

describe('Survey debug 3', () => {
  it('test surveyId masking', () => {
    const payload = buildMaskedExportPayload({
      ...require('../caseEngine.js').createEmptyRecord(),
      surveyId: 'SRV-2026-001',
    });
    const { caseRecord, maskedFields } = payload;
    console.log('caseRecord.surveyId:', JSON.stringify(caseRecord.surveyId));
    console.log('maskedFields:', maskedFields);
    console.log('Has SRV:', caseRecord.surveyId?.includes('SRV'));
  });
});
