// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { buildMaskedExportPayload } from '../caseEngine.js';
import { createEmptyRecord } from '../caseEngine.js';

describe('Bank debug', () => {
  it('test bank account masking', () => {
    const record = {
      ...createEmptyRecord(),
      bankAccountRef: '391045672819',
    };
    console.log('normalizeRecord bankAccountRef:', record.bankAccountRef);
    const payload = buildMaskedExportPayload(record);
    const { maskedFields, caseRecord } = payload;
    console.log('maskedFields:', maskedFields);
    console.log('caseRecord.bankAccountRef:', caseRecord.bankAccountRef);
  });
});
