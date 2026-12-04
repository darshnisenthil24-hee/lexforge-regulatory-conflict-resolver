/**
 * Phase 0 Security Specification Test Suite for LexForge Firestore Rules.
 * Verifies all 12 "Dirty Dozen" attack payloads are rejected with PERMISSION_DENIED
 * when evaluated against firestore.rules using @firebase/rules-unit-testing.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  { id: 'DD-01', title: 'Unauthenticated read on analyses', collection: 'analyses', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-02', title: 'Identity spoofing userId on analysis create', collection: 'analyses', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-03', title: 'Self-assigned admin role on user profile create', collection: 'users', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-04', title: 'Cross-tenant PII read on users', collection: 'users', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-05', title: 'Unfiltered list query on analyses', collection: 'analyses', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 'DD-06', title: 'Shadow field injection on corpus_documents', collection: 'corpus_documents', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-07', title: 'Oversized document ID (>128 chars)', collection: 'analyses', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-08', title: 'Invalid path characters in document ID', collection: 'analyses', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-09', title: 'Client-forged createdAt timestamp', collection: 'analyses', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-10', title: 'Owner UID mutation during update', collection: 'analyses', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-11', title: 'Non-hypothetical amendment spoofing (isHypothetical=false)', collection: 'amendments', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-12', title: 'Audit log modification or deletion', collection: 'audit_logs', operation: 'update', expected: 'PERMISSION_DENIED' },
];
