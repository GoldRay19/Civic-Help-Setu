// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { detectCaseReviewFlags, createEmptyRecord } from '../caseEngine.js';

describe('Debug human review', () => {
  it('test human review flag', () => {
    const record = {
      ...createEmptyRecord(),
      humanReviewFlag: true,
      humanReviewNote: '',
    };
    console.log('humanReviewFlag:', record.humanReviewFlag);
    console.log('humanReviewNote:', JSON.stringify(record.humanReviewNote));
    console.log('!humanReviewNote:', !record.humanReviewNote);
    
    const flags = detectCaseReviewFlags(record);
    console.log('Flags length:', flags.length);
    flags.forEach((f, i) => {
      console.log('Flag', i, ':', f.code);
    });
    expect(flags.some((f) => f.code === 'human_review_required')).toBe(true);
  });
});
