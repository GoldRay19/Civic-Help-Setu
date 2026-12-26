// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { buildMaskedExportPayload, createEmptyRecord, normalizeRecord } from '../caseEngine.js';

describe('Mask debug 3', () => {
  it('test normalize and mask', () => {
    const raw = {
      ...createEmptyRecord(),
      identityRef: '1234 5678 9012',
      bankAccountRef: '391045672819',
      ifscRef: 'SBIN0004321',
      upiRef: 'user@okbank',
      phoneRef: '9876501234',
      emailRef: 'test@example.org',
    };
    const normalized = normalizeRecord(raw);
    console.log('normalized.bankAccountRef:', normalized.bankAccountRef);
    console.log('normalized.upiRef:', normalized.upiRef);
    console.log('normalized keys:', Object.keys(normalized).filter(k => k.includes('Bank') || k.includes('UPI') || k.includes('ifsc') || k.includes('Account')));
    
    const payload = buildMaskedExportPayload(raw);
    const { maskedFields, caseRecord } = payload;
    console.log('maskedFields:', maskedFields);
    console.log('caseRecord.bankAccountRef:', caseRecord.bankAccountRef);
    console.log('caseRecord.upiRef:', caseRecord.upiRef);
    console.log('caseRecord.ifscRef:', caseRecord.ifscRef);
  });
});
