import { describe, it, expect } from 'vitest';
import {
  GOV_SCHOOL_AUDIT_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  INSPECTION_DIMENSIONS,
} from '../schemas/governmentSchoolBuildingSafetySchema.js';

describe('governmentSchoolBuildingSafetySchema smoke test', () => {
  it('exposes expected schema versions and 7 inspection dimensions', () => {
    expect(GOV_SCHOOL_AUDIT_SCHEMA_VERSION).toBe('1.0.0');
    expect(SUPPORTED_SCHEMA_VERSIONS).toContain('1.1.0');
    expect(INSPECTION_DIMENSIONS).toHaveLength(7);
  });
});
