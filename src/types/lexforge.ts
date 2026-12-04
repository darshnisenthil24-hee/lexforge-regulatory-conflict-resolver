export type Jurisdiction = 'India' | 'EU' | 'USA' | 'UK' | 'Singapore';

export type VerificationMode =
  | 'verified_ai_rag'
  | 'insufficient_evidence'
  | 'demo_simulation';

export type AnalysisStatus =
  | 'completed'
  | 'review_required'
  | 'blocked_rights_violation'
  | 'archived';

export type RiskLevel = 'critical' | 'high' | 'moderate' | 'low' | 'unverified';

export type ConflictNature =
  | 'Direct Legal Conflict'
  | 'Operational Tension'
  | 'Compatible Obligation'
  | 'Insufficient Evidence';

export type ConflictSeverity = 'Critical' | 'High' | 'Moderate' | 'Low';

export type AgentStageId =
  | 'regulatory_research'
  | 'jurisdiction_mapping'
  | 'conflict_detection'
  | 'architecture_engineering'
  | 'continuous_compliance';

export type AgentRunStatus = 'pending' | 'running' | 'completed' | 'warning' | 'error';

export interface StatutoryProvision {
  id: string;
  title: string;
  jurisdiction: Jurisdiction;
  legislationTitle: string;
  section: string;
  subsection?: string;
  effectiveDate: string;
  sourceFilename: string;
  sourceType: 'built_in_statute' | 'uploaded_document';
  content: string;
  keywords: string[];
  createdAt?: string;
}

export interface CitationEvidence {
  corpusDocId: string;
  jurisdiction: Jurisdiction;
  legislationTitle: string;
  section: string;
  subsection: string;
  sourceDocument: string;
  exactQuotation: string;
  verifiedInCorpus: boolean;
}

export interface ConflictClauseSide {
  jurisdiction: Jurisdiction;
  legislationTitle: string;
  section: string;
  subsection: string;
  sourceDocument: string;
  exactQuotation: string;
  verifiedInCorpus: boolean;
  requirementSummary: string;
}

export interface ConflictMatrixItem {
  conflictId: string;
  sideA: ConflictClauseSide;
  sideB: ConflictClauseSide;
  nature: ConflictNature;
  severity: ConflictSeverity;
  explanation: string;
  recommendedWorkaround: string;
  evidenceStatus: 'verified' | 'insufficient_evidence';
  highlightedConflictTerms: string[];
  mitigated?: boolean;
}

export interface ArchitectureNode {
  id: string;
  label: string;
  category:
    | 'regional_storage'
    | 'audit_gateway'
    | 'federated_audit'
    | 'encryption'
    | 'access_control'
    | 'privacy_computation'
    | 'transfer_control';
  jurisdictionScope: string;
  x: number;
  y: number;
  description: string;
  implementationSteps: string[];
  supportingCitations: CitationEvidence[];
  remainingRisks: string[];
}

export interface ArchitectureEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  protocol: string;
  encrypted: boolean;
}

export interface ArchitectureBlueprint {
  summary: string;
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  residualRisks: string[];
}

export interface PolicySection {
  id: string;
  heading: string;
  content: string;
  citations: CitationEvidence[];
}

export interface RightsGuardianCheck {
  rightName: string;
  status: 'protected' | 'blocked_violation' | 'warning';
  details: string;
  blockingReason?: string;
  statutoryBasis: CitationEvidence[];
}

export interface RightsGuardianReport {
  overallStatus: 'compliant' | 'blocked';
  blockedRecommendations: string[];
  checks: RightsGuardianCheck[];
}

export interface AgentExecutionState {
  id: AgentStageId;
  name: string;
  role: string;
  status: AgentRunStatus;
  progress: number;
  summary: string;
  findings: string[];
  citationsRetrieved: number;
}

export interface ComplianceInputSpec {
  productFeature: string;
  description: string;
  industry: string;
  jurisdictions: Jurisdiction[];
  dataCategories: string[];
  storageLocations: string[];
  processingLocations: string[];
  crossBorderTransfers: string;
  auditRequirements: string;
  corpusScope: 'all_corpus' | 'uploaded_only';
}

export interface ComplianceAnalysisResult {
  verificationMode: VerificationMode;
  insufficientEvidenceNotice?: string;
  riskLevel: RiskLevel;
  executiveSummary: string;
  agents: AgentExecutionState[];
  retrievedCitations: CitationEvidence[];
  conflicts: ConflictMatrixItem[];
  architecture: ArchitectureBlueprint;
  policySections: PolicySection[];
  rightsGuardian: RightsGuardianReport;
  disclaimer: string;
}

export interface ComplianceAnalysisRecord {
  id: string;
  userId: string;
  productFeature: string;
  industry: string;
  jurisdictions: Jurisdiction[];
  verificationMode: VerificationMode;
  status: AnalysisStatus;
  riskLevel: RiskLevel;
  conflictCount: number;
  resolvedCount: number;
  inputSpec: ComplianceInputSpec;
  resultPayload: ComplianceAnalysisResult;
  createdAt: string;
  updatedAt: string;
}

export interface AmendmentImpactSummary {
  previousConflictCount: number;
  newConflictCount: number;
  previousRiskLevel: RiskLevel;
  newRiskLevel: RiskLevel;
  changedObligations: string[];
  newlyDetectedConflicts: ConflictMatrixItem[];
  resolvedOrShiftedConflicts: string[];
  architectureUpdates: string[];
  policyUpdates: string[];
  rightsGuardianImpact: string;
}

export interface SimulatedAmendmentRecord {
  id: string;
  userId: string;
  analysisId: string;
  jurisdiction: Jurisdiction;
  title: string;
  proposedClause: string;
  isHypothetical: true;
  simulationMode: 'ai_simulation' | 'demo_simulation';
  impactSummary: AmendmentImpactSummary;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  userId: string;
  action: string;
  targetType: 'analysis' | 'corpus_document' | 'amendment' | 'rights_guardian' | 'policy_export';
  targetId: string;
  details: string;
  createdAt: string;
}

export interface RegulatoryTimelineItem {
  id: string;
  date: string;
  jurisdiction: Jurisdiction;
  legislation: string;
  title: string;
  impact: string;
  category: 'Localization' | 'AI Governance' | 'Breach Notice' | 'Cross-Border' | 'User Rights';
}

export const LEXFORGE_DISCLAIMER =
  'LexForge generates compliance-engineering drafts and technical recommendations, not formal legal counsel. It does not replace qualified legal professionals.';

export const INSUFFICIENT_EVIDENCE_MESSAGE =
  'INSUFFICIENT LEGAL EVIDENCE – NO VERIFIED CONCLUSION GENERATED.';
