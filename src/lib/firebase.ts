import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AuditLogRecord,
  ComplianceAnalysisRecord,
  Jurisdiction,
  SimulatedAmendmentRecord,
  StatutoryProvision,
} from '../types/lexforge.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const;

export type OperationTypeValue = (typeof OperationType)[keyof typeof OperationType];

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationTypeValue;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationTypeValue,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleAuthProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  organization?: string;
  role: 'analyst' | 'admin';
  defaultJurisdictions?: Jurisdiction[];
  strictEvidenceMode: boolean;
}

export async function ensureUserProfile(user: User): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        organization: data.organization,
        role: data.role,
        defaultJurisdictions: data.defaultJurisdictions,
        strictEvidenceMode: Boolean(data.strictEvidenceMode),
      };
    }

    const newProfile: UserProfileRecord = {
      uid: user.uid,
      email: user.email || 'user@enterprise.local',
      displayName: user.displayName || user.email?.split('@')[0] || 'Compliance Architect',
      organization: 'Global Compliance Engineering',
      role: 'analyst',
      defaultJurisdictions: ['India', 'EU', 'USA'],
      strictEvidenceMode: true,
    };

    await setDoc(ref, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  updates: {
    displayName: string;
    organization: string;
    defaultJurisdictions: Jurisdiction[];
    strictEvidenceMode: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.slice(0, 120),
      organization: updates.organization.slice(0, 160),
      defaultJurisdictions: updates.defaultJurisdictions.slice(0, 5),
      strictEvidenceMode: updates.strictEvidenceMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserCorpusDocuments(uid: string): Promise<StatutoryProvision[]> {
  const path = 'corpus_documents';
  try {
    const q = query(
      collection(db, 'corpus_documents'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        title: data.title,
        jurisdiction: data.jurisdiction,
        legislationTitle: data.legislationTitle,
        section: data.section,
        subsection: data.subsection || data.section,
        effectiveDate: data.effectiveDate || '2025-01-01',
        sourceFilename: data.sourceFilename,
        sourceType: 'uploaded_document',
        content: data.content,
        keywords: [String(data.jurisdiction).toLowerCase(), 'uploaded'],
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCorpusDocument(
  uid: string,
  docInput: Omit<StatutoryProvision, 'id' | 'sourceType' | 'keywords' | 'createdAt'>
): Promise<StatutoryProvision> {
  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `corpus_documents/${id}`;
  try {
    await setDoc(doc(db, 'corpus_documents', id), {
      id,
      userId: uid,
      title: docInput.title.slice(0, 240),
      jurisdiction: docInput.jurisdiction,
      legislationTitle: docInput.legislationTitle.slice(0, 240),
      section: docInput.section.slice(0, 120),
      subsection: (docInput.subsection || docInput.section).slice(0, 120),
      sourceFilename: docInput.sourceFilename.slice(0, 200),
      effectiveDate: (docInput.effectiveDate || '2025-01-01').slice(0, 40),
      content: docInput.content.slice(0, 120000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...docInput,
      id,
      sourceType: 'uploaded_document',
      keywords: [docInput.jurisdiction.toLowerCase(), 'uploaded'],
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCorpusDocument(docId: string): Promise<void> {
  const path = `corpus_documents/${docId}`;
  try {
    await deleteDoc(doc(db, 'corpus_documents', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserAnalyses(uid: string): Promise<ComplianceAnalysisRecord[]> {
  const path = 'analyses';
  try {
    const q = query(
      collection(db, 'analyses'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        userId: data.userId,
        productFeature: data.productFeature,
        industry: data.industry,
        jurisdictions: data.jurisdictions,
        verificationMode: data.verificationMode,
        status: data.status,
        riskLevel: data.riskLevel,
        conflictCount: data.conflictCount,
        resolvedCount: data.resolvedCount,
        inputSpec: data.inputSpec,
        resultPayload: data.resultPayload,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveComplianceAnalysis(
  uid: string,
  record: Omit<ComplianceAnalysisRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<ComplianceAnalysisRecord> {
  const id = `an-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `analyses/${id}`;
  try {
    await setDoc(doc(db, 'analyses', id), {
      id,
      userId: uid,
      productFeature: record.productFeature.slice(0, 200),
      industry: record.industry.slice(0, 100),
      jurisdictions: record.jurisdictions.slice(0, 5),
      verificationMode: record.verificationMode,
      status: record.status,
      riskLevel: record.riskLevel,
      conflictCount: record.conflictCount,
      resolvedCount: record.resolvedCount,
      inputSpec: record.inputSpec,
      resultPayload: record.resultPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const nowIso = new Date().toISOString();
    return {
      ...record,
      id,
      userId: uid,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteComplianceAnalysis(analysisId: string): Promise<void> {
  const path = `analyses/${analysisId}`;
  try {
    await deleteDoc(doc(db, 'analyses', analysisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserAmendments(uid: string): Promise<SimulatedAmendmentRecord[]> {
  const path = 'amendments';
  try {
    const q = query(
      collection(db, 'amendments'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        userId: data.userId,
        analysisId: data.analysisId,
        jurisdiction: data.jurisdiction,
        title: data.title,
        proposedClause: data.proposedClause,
        isHypothetical: true,
        simulationMode: data.simulationMode,
        impactSummary: data.impactSummary,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSimulatedAmendment(
  uid: string,
  amendment: Omit<SimulatedAmendmentRecord, 'id' | 'userId' | 'createdAt'>
): Promise<SimulatedAmendmentRecord> {
  const id = `amd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `amendments/${id}`;
  try {
    await setDoc(doc(db, 'amendments', id), {
      id,
      userId: uid,
      analysisId: amendment.analysisId,
      jurisdiction: amendment.jurisdiction,
      title: amendment.title.slice(0, 240),
      proposedClause: amendment.proposedClause.slice(0, 20000),
      isHypothetical: true,
      simulationMode: amendment.simulationMode,
      impactSummary: amendment.impactSummary,
      createdAt: serverTimestamp(),
    });
    return {
      ...amendment,
      id,
      userId: uid,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAuditLogs(uid: string): Promise<AuditLogRecord[]> {
  const path = 'audit_logs';
  try {
    const q = query(
      collection(db, 'audit_logs'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        userId: data.userId,
        action: data.action,
        targetType: data.targetType,
        targetId: data.targetId,
        details: data.details,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function appendAuditLog(
  uid: string,
  entry: Omit<AuditLogRecord, 'id' | 'userId' | 'createdAt'>
): Promise<AuditLogRecord> {
  const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `audit_logs/${id}`;
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      id,
      userId: uid,
      action: entry.action.slice(0, 100),
      targetType: entry.targetType,
      targetId: entry.targetId.slice(0, 128),
      details: entry.details.slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    return {
      ...entry,
      id,
      userId: uid,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
