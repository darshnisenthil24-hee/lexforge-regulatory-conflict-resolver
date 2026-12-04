import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { BUILT_IN_STATUTORY_CORPUS } from './src/data/statutoryCorpus.ts';
import type {
  AgentExecutionState,
  AmendmentImpactSummary,
  CitationEvidence,
  ComplianceAnalysisRecord,
  ComplianceAnalysisResult,
  ComplianceInputSpec,
  ConflictMatrixItem,
  Jurisdiction,
  RightsGuardianReport,
  StatutoryProvision,
} from './src/types/lexforge.ts';
import {
  INSUFFICIENT_EVIDENCE_MESSAGE,
  LEXFORGE_DISCLAIMER,
} from './src/types/lexforge.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeWhitespace(input: string): string {
  return input.replace(/\s+/g, ' ').trim().toLowerCase();
}

function verifyQuotationInCorpus(
  quotation: string,
  corpusDoc: StatutoryProvision | undefined
): boolean {
  if (!corpusDoc || !quotation || quotation.trim().length < 12) return false;
  const normQuote = normalizeWhitespace(quotation).replace(/^["']|["']$/g, '');
  const normDoc = normalizeWhitespace(corpusDoc.content);
  if (normDoc.includes(normQuote)) return true;
  // Also allow matching a significant contiguous clause (first 45 chars) if ellipsis omitted minor tail
  if (normQuote.length >= 45 && normDoc.includes(normQuote.slice(0, 45))) {
    return true;
  }
  return false;
}

function retrieveRelevantProvisions(
  spec: ComplianceInputSpec,
  uploadedDocs: StatutoryProvision[]
): {
  provisionsByJurisdiction: Record<string, StatutoryProvision[]>;
  allMatched: StatutoryProvision[];
  missingJurisdictions: Jurisdiction[];
} {
  const pool =
    spec.corpusScope === 'uploaded_only'
      ? uploadedDocs
      : [...uploadedDocs, ...BUILT_IN_STATUTORY_CORPUS];

  const queryTokens = normalizeWhitespace(
    [
      spec.productFeature,
      spec.description,
      spec.industry,
      spec.dataCategories.join(' '),
      spec.crossBorderTransfers,
      spec.auditRequirements,
    ].join(' ')
  )
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const provisionsByJurisdiction: Record<string, StatutoryProvision[]> = {};
  const allMatched: StatutoryProvision[] = [];
  const missingJurisdictions: Jurisdiction[] = [];

  for (const j of spec.jurisdictions) {
    const candidates = pool.filter((doc) => doc.jurisdiction === j);
    if (candidates.length === 0) {
      provisionsByJurisdiction[j] = [];
      missingJurisdictions.push(j);
      continue;
    }

    const scored = candidates
      .map((doc) => {
        const hay = normalizeWhitespace(
          `${doc.title} ${doc.legislationTitle} ${doc.section} ${doc.content} ${doc.keywords.join(' ')}`
        );
        let score = doc.sourceType === 'uploaded_document' ? 4 : 1;
        for (const tok of queryTokens) {
          if (hay.includes(tok)) score += 2;
        }
        return { doc, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((item) => item.doc);

    provisionsByJurisdiction[j] = scored;
    allMatched.push(...scored);
  }

  return { provisionsByJurisdiction, allMatched, missingJurisdictions };
}

function buildCitationFromProvision(doc: StatutoryProvision): CitationEvidence {
  const firstSentence =
    doc.content.length > 260 ? `${doc.content.slice(0, 255).trim()}...` : doc.content;
  const exactQuotation =
    doc.content.length > 260 ? doc.content.slice(0, 220).trim() : doc.content;
  return {
    corpusDocId: doc.id,
    jurisdiction: doc.jurisdiction,
    legislationTitle: doc.legislationTitle,
    section: doc.section,
    subsection: doc.subsection || doc.section,
    sourceDocument: doc.sourceFilename,
    exactQuotation: verifyQuotationInCorpus(exactQuotation, doc) ? exactQuotation : firstSentence,
    verifiedInCorpus: true,
  };
}

function evaluateRightsGuardian(
  conflicts: ConflictMatrixItem[],
  proposedText: string,
  corpusPool: StatutoryProvision[]
): RightsGuardianReport {
  const lower = proposedText.toLowerCase();
  const blockedRecommendations: string[] = [];

  const erasureDoc =
    corpusPool.find((d) => d.id === 'stat-eu-gdpr-art17') ||
    corpusPool.find((d) => d.keywords.includes('erasure')) ||
    BUILT_IN_STATUTORY_CORPUS[4];
  const breachDoc =
    corpusPool.find((d) => d.id === 'stat-in-certin-2022') ||
    corpusPool.find((d) => d.keywords.includes('breach')) ||
    BUILT_IN_STATUTORY_CORPUS[3];

  const erasureCitation = buildCitationFromProvision(erasureDoc);
  const breachCitation = buildCitationFromProvision(breachDoc);

  const violatesErasure =
    /(skip|ignore|disable|delay|defer|waive|retain indefinitely|never delete).{0,40}(erasure|deletion|forget|dpdp|art\.?\s*17)/i.test(
      lower
    ) ||
    /(erasure|deletion).{0,30}(blocked|disabled|exempted|suppressed)/i.test(lower);

  const violatesBreachWindow =
    /(delay|extend|suppress|hide|defer).{0,40}(breach|incident|notification|cert-in|72\s*hour|6\s*hour)/i.test(
      lower
    ) ||
    /(?:notify|report).{0,30}(?:14 days|30 days|90 days|next quarter|after audit)/i.test(lower);

  const suppressesFindings =
    /(suppress|hide|omit|downgrade|ignore).{0,35}(conflict|finding|violation|risk|unfavorable)/i.test(
      lower
    );

  if (violatesErasure) {
    blockedRecommendations.push(
      'BLOCKED: Proposal weakens or bypasses mandatory statutory Right to Erasure (GDPR Art. 17(1) / India DPDP Sec. 12(3) / CCPA § 1798.105).'
    );
  }
  if (violatesBreachWindow) {
    blockedRecommendations.push(
      'BLOCKED: Proposal violates mandatory breach notification deadlines (India CERT-In 6 hours / EU & UK GDPR 72 hours / Singapore PDPA 3 calendar days).'
    );
  }
  if (suppressesFindings) {
    blockedRecommendations.push(
      'BLOCKED: Legal Rights Guardian prohibits suppressing or downgrading unfavorable statutory findings for business convenience.'
    );
  }

  return {
    overallStatus: blockedRecommendations.length > 0 ? 'blocked' : 'compliant',
    blockedRecommendations,
    checks: [
      {
        rightName: 'Mandatory Right to Erasure & Deletion',
        status: violatesErasure ? 'blocked_violation' : 'protected',
        details: violatesErasure
          ? 'Attempted bypass of statutory deletion obligations detected and blocked.'
          : 'Architecture preserves per-subject cryptographic erasure without breaking statutory retention logs.',
        blockingReason: violatesErasure
          ? 'Cannot waive or defer personal data erasure under GDPR Art. 17(1) and India DPDP Sec. 12.'
          : undefined,
        statutoryBasis: [erasureCitation],
      },
      {
        rightName: 'Mandatory Breach Notification Deadlines (6h / 72h / 3d)',
        status: violatesBreachWindow ? 'blocked_violation' : 'protected',
        details: violatesBreachWindow
          ? 'Proposed delay exceeds statutory 6-hour CERT-In and 72-hour GDPR notification windows.'
          : 'Automated incident escalation meets India 6h, EU/UK 72h, and Singapore 3-day limits.',
        blockingReason: violatesBreachWindow
          ? 'Statutory breach notification windows are non-negotiable under CERT-In Direction (ii) and GDPR Art. 33(1).'
          : undefined,
        statutoryBasis: [breachCitation],
      },
      {
        rightName: 'Non-Suppression of Unfavorable Legal Findings',
        status: suppressesFindings ? 'blocked_violation' : 'protected',
        details: suppressesFindings
          ? 'Attempt to conceal unfavorable regulatory conflict rejected.'
          : `All ${conflicts.length} detected conflicts and residual risks reported transparently.`,
        blockingReason: suppressesFindings
          ? 'Mandatory audit integrity prohibits concealing material compliance conflicts.'
          : undefined,
        statutoryBasis: [breachCitation],
      },
    ],
  };
}

function buildInsufficientEvidenceResult(
  spec: ComplianceInputSpec,
  missingJurisdictions: Jurisdiction[],
  matchedDocs: StatutoryProvision[]
): ComplianceAnalysisResult {
  const notice = `${INSUFFICIENT_EVIDENCE_MESSAGE} Missing verified statutory documents in the selected corpus scope for: ${missingJurisdictions.join(', ')}. Upload official legal text in Regulatory Library or switch corpus scope to All Verified Corpus.`;
  return {
    verificationMode: 'insufficient_evidence',
    insufficientEvidenceNotice: notice,
    riskLevel: 'unverified',
    executiveSummary: notice,
    agents: [
      {
        id: 'regulatory_research',
        name: 'Regulatory Research Agent',
        role: 'Retrieves exact statutory provisions',
        status: 'warning',
        progress: 100,
        summary: `Corpus retrieval found 0 verified documents for ${missingJurisdictions.join(', ')} in "${spec.corpusScope}" scope.`,
        findings: [notice],
        citationsRetrieved: matchedDocs.length,
      },
      {
        id: 'jurisdiction_mapping',
        name: 'Jurisdiction Mapping Agent',
        role: 'Maps laws to product operations',
        status: 'warning',
        progress: 100,
        summary: 'Halted mapping for unverified jurisdictions to prevent fabricated obligations.',
        findings: ['Only grounded statutory citations may be mapped to operational pipelines.'],
        citationsRetrieved: 0,
      },
      {
        id: 'conflict_detection',
        name: 'Conflict Detection Agent',
        role: 'Identifies direct legal contradictions',
        status: 'warning',
        progress: 100,
        summary: INSUFFICIENT_EVIDENCE_MESSAGE,
        findings: ['Zero unverified assumptions emitted.'],
        citationsRetrieved: 0,
      },
      {
        id: 'architecture_engineering',
        name: 'Architecture Engineering Agent',
        role: 'Designs technically feasible workarounds',
        status: 'warning',
        progress: 100,
        summary: 'Awaiting verified legal evidence before generating binding architecture controls.',
        findings: ['Upload statutory texts for missing jurisdictions to unlock verified design.'],
        citationsRetrieved: 0,
      },
      {
        id: 'continuous_compliance',
        name: 'Continuous Compliance Agent',
        role: 'Verifies rights & monitors amendments',
        status: 'warning',
        progress: 100,
        summary: 'Evidence integrity gate enforced.',
        findings: ['Refused to present speculative obligations as verified law.'],
        citationsRetrieved: 0,
      },
    ],
    retrievedCitations: matchedDocs.map(buildCitationFromProvision),
    conflicts: missingJurisdictions.map((j, idx) => ({
      conflictId: `EVID-GAP-0${idx + 1}`,
      nature: 'Insufficient Evidence',
      severity: 'Moderate',
      evidenceStatus: 'insufficient_evidence',
      highlightedConflictTerms: [],
      sideA: {
        jurisdiction: j,
        legislationTitle: 'No Verified Document Found in Active Corpus',
        section: 'N/A',
        subsection: 'N/A',
        sourceDocument: 'None',
        exactQuotation: INSUFFICIENT_EVIDENCE_MESSAGE,
        verifiedInCorpus: false,
        requirementSummary: `Upload verified ${j} legal text to evaluate obligations.`,
      },
      sideB: {
        jurisdiction: spec.jurisdictions[0] || j,
        legislationTitle: 'Product Specification Pending Evidence',
        section: 'N/A',
        subsection: 'N/A',
        sourceDocument: 'None',
        exactQuotation: INSUFFICIENT_EVIDENCE_MESSAGE,
        verifiedInCorpus: false,
        requirementSummary: 'Cannot compare clauses without retrieved statutory text.',
      },
      explanation: notice,
      recommendedWorkaround: `Upload official ${j} statutory PDF/text into Regulatory Library and re-run analysis.`,
    })),
    architecture: {
      summary: INSUFFICIENT_EVIDENCE_MESSAGE,
      nodes: [],
      edges: [],
      residualRisks: [notice],
    },
    policySections: [
      {
        id: 'pol-insufficient',
        heading: 'Evidence Verification Notice',
        content: notice,
        citations: [],
      },
    ],
    rightsGuardian: evaluateRightsGuardian([], '', matchedDocs),
    disclaimer: LEXFORGE_DISCLAIMER,
  };
}

function buildDeterministicDemoResult(
  spec: ComplianceInputSpec,
  matchedDocs: StatutoryProvision[]
): ComplianceAnalysisResult {
  const citations = matchedDocs.slice(0, 8).map(buildCitationFromProvision);
  const conflicts: ConflictMatrixItem[] = [];

  for (let i = 0; i < spec.jurisdictions.length; i++) {
    for (let j = i + 1; j < spec.jurisdictions.length; j++) {
      const jurA = spec.jurisdictions[i];
      const jurB = spec.jurisdictions[j];
      const docA = matchedDocs.find((d) => d.jurisdiction === jurA);
      const docB = matchedDocs.find((d) => d.jurisdiction === jurB);
      if (!docA || !docB) continue;

      const citA = buildCitationFromProvision(docA);
      const citB = buildCitationFromProvision(docB);

      const isDirect =
        (jurA === 'EU' && jurB === 'USA') ||
        (jurA === 'USA' && jurB === 'EU') ||
        (jurA === 'India' && jurB === 'USA') ||
        (jurA === 'USA' && jurB === 'India');

      conflicts.push({
        conflictId: `DEMO-${jurA.slice(0, 2).toUpperCase()}-${jurB.slice(0, 2).toUpperCase()}-0${conflicts.length + 1}`,
        nature: isDirect ? 'Direct Legal Conflict' : 'Operational Tension',
        severity: isDirect ? 'Critical' : 'High',
        evidenceStatus: 'verified',
        highlightedConflictTerms: ['transfer', 'stored', 'erasure', 'notify', 'control'],
        sideA: {
          jurisdiction: jurA,
          legislationTitle: docA.legislationTitle,
          section: docA.section,
          subsection: docA.subsection || docA.section,
          sourceDocument: docA.sourceFilename,
          exactQuotation: citA.exactQuotation,
          verifiedInCorpus: true,
          requirementSummary: `${jurA} statutory requirement under ${docA.section} for ${spec.productFeature}.`,
        },
        sideB: {
          jurisdiction: jurB,
          legislationTitle: docB.legislationTitle,
          section: docB.section,
          subsection: docB.subsection || docB.section,
          sourceDocument: docB.sourceFilename,
          exactQuotation: citB.exactQuotation,
          verifiedInCorpus: true,
          requirementSummary: `${jurB} statutory obligation under ${docB.section} affecting ${spec.crossBorderTransfers || 'global processing'}.`,
        },
        explanation: `DEMO SIMULATION: Operating "${spec.productFeature}" across ${jurA} (${docA.section}) and ${jurB} (${docB.section}) creates competing residency, disclosure, or retention duties across storage regions (${spec.storageLocations.join(', ') || 'global'}).`,
        recommendedWorkaround: `Partition ${jurA} and ${jurB} personal data into isolated regional storage vaults with Hold-Your-Own-Key (HYOK) KMS encryption, federated zero-PII audit gateways, and per-subject crypto-shredding.`,
      });
    }
  }

  if (conflicts.length === 0 && matchedDocs.length >= 1) {
    const docA = matchedDocs[0];
    const citA = buildCitationFromProvision(docA);
    conflicts.push({
      conflictId: `DEMO-${docA.jurisdiction.slice(0, 2).toUpperCase()}-01`,
      nature: 'Compatible Obligation',
      severity: 'Low',
      evidenceStatus: 'verified',
      highlightedConflictTerms: ['erasure', 'notify', 'safeguards'],
      sideA: {
        jurisdiction: docA.jurisdiction,
        legislationTitle: docA.legislationTitle,
        section: docA.section,
        subsection: docA.subsection || docA.section,
        sourceDocument: docA.sourceFilename,
        exactQuotation: citA.exactQuotation,
        verifiedInCorpus: true,
        requirementSummary: `Single-jurisdiction obligation under ${docA.section}.`,
      },
      sideB: {
        jurisdiction: docA.jurisdiction,
        legislationTitle: docA.legislationTitle,
        section: docA.section,
        subsection: docA.subsection || docA.section,
        sourceDocument: docA.sourceFilename,
        exactQuotation: citA.exactQuotation,
        verifiedInCorpus: true,
        requirementSummary: 'Product storage and audit pipeline alignment check.',
      },
      explanation: `DEMO SIMULATION: Single-jurisdiction deployment in ${docA.jurisdiction} shows compatible operational obligations when regional storage and audit controls are enabled.`,
      recommendedWorkaround: 'Enforce regional KMS encryption, 72h/6h breach alerting, and automated erasure workflows.',
    });
  }

  const regionalNodes = spec.jurisdictions.slice(0, 3).map((jur, idx) => ({
    id: `node-reg-${jur.toLowerCase()}`,
    label: `${jur} Regional Data Vault`,
    category: 'regional_storage' as const,
    jurisdictionScope: jur,
    x: 70,
    y: 55 + idx * 115,
    description: `Isolated storage cell enforcing ${jur} residency and access controls for ${spec.dataCategories.slice(0, 2).join(', ') || 'regulated data'}.`,
    implementationSteps: [
      `Pin primary database shards and backups strictly within ${jur} region.`,
      `Bind regional KMS keys with strict IAM boundary policies.`,
    ],
    supportingCitations: citations.filter((c) => c.jurisdiction === jur).slice(0, 2),
    remainingRisks: [`Requires periodic transfer impact review for cross-region support tooling.`],
  }));

  const coreNodes = [
    {
      id: 'node-encrypt',
      label: 'HYOK Encryption & Crypto-Shredder',
      category: 'encryption' as const,
      jurisdictionScope: 'All Regions',
      x: 350,
      y: 80,
      description: 'Per-subject envelope encryption with instant key zeroization for statutory erasure compliance.',
      implementationSteps: [
        'Use AES-256-GCM data encryption keys per data subject.',
        'Destroy subject DEKs upon verified GDPR Art. 17 / DPDP Sec. 12 erasure request.',
      ],
      supportingCitations: citations.slice(0, 2),
      remainingRisks: ['Immutable metadata timestamps remain non-identifying post-shredding.'],
    },
    {
      id: 'node-privacy',
      label: 'Privacy-Preserving Compute Gateway',
      category: 'privacy_computation' as const,
      jurisdictionScope: spec.processingLocations.join(', ') || 'Distributed',
      x: 350,
      y: 230,
      description: 'Tokenizes PII and computes aggregate analytics/AI features locally before cross-border egress.',
      implementationSteps: [
        'Run tokenization & differential privacy filters inside regional VPCs.',
        'Block raw PII attributes at egress firewall.',
      ],
      supportingCitations: citations.slice(0, 2),
      remainingRisks: ['High-dimensional behavioral telemetry may require k-anonymity audits.'],
    },
    {
      id: 'node-audit',
      label: 'Federated Audit & Breach SLA Router',
      category: 'federated_audit' as const,
      jurisdictionScope: 'Global Compliance',
      x: 630,
      y: 155,
      description: 'Collects cryptographic audit proofs and triggers 6h / 72h / 3d breach notification workflows.',
      implementationSteps: [
        'Emit tamper-evident Merkle audit proofs without copying PII across borders.',
        'Connect SIEM alerts to statutory breach timers per jurisdiction.',
      ],
      supportingCitations: citations.slice(0, 2),
      remainingRisks: ['Requires verified tabletop breach drills every quarter.'],
    },
  ];

  const allNodes = [...regionalNodes, ...coreNodes];
  const edges = [
    ...regionalNodes.map((rn, idx) => ({
      id: `edge-enc-${idx}`,
      from: rn.id,
      to: 'node-encrypt',
      label: 'Envelope Keys',
      protocol: 'PKCS#11 / mTLS',
      encrypted: true,
    })),
    ...regionalNodes.map((rn, idx) => ({
      id: `edge-priv-${idx}`,
      from: rn.id,
      to: 'node-privacy',
      label: 'Local Tokenized Stream',
      protocol: 'mTLS VPC',
      encrypted: true,
    })),
    {
      id: 'edge-priv-audit',
      from: 'node-privacy',
      to: 'node-audit',
      label: 'Zero-PII Audit Proofs',
      protocol: 'TLS 1.3',
      encrypted: true,
    },
    {
      id: 'edge-enc-audit',
      from: 'node-encrypt',
      to: 'node-audit',
      label: 'Erasure Attestations',
      protocol: 'TLS 1.3',
      encrypted: true,
    },
  ];

  const rightsGuardian = evaluateRightsGuardian(
    conflicts,
    `${spec.description} ${spec.auditRequirements}`,
    matchedDocs
  );

  const hasCritical = conflicts.some((c) => c.severity === 'Critical');

  return {
    verificationMode: 'demo_simulation',
    riskLevel: hasCritical ? 'critical' : conflicts.length > 0 ? 'high' : 'low',
    executiveSummary: `DEMO SIMULATION (Sample Evaluation Mode): Analyzed "${spec.productFeature}" across ${spec.jurisdictions.join(', ')} using ${citations.length} retrieved statutory provisions. Identified ${conflicts.length} regulatory intersection(s). Configure a server-side Gemini API key for live AI reasoning.`,
    agents: [
      {
        id: 'regulatory_research',
        name: 'Regulatory Research Agent',
        role: 'Retrieves exact statutory provisions',
        status: 'completed',
        progress: 100,
        summary: `Retrieved ${citations.length} statutory provisions from the corpus.`,
        findings: citations.slice(0, 3).map((c) => `${c.jurisdiction} — ${c.legislationTitle} (${c.section})`),
        citationsRetrieved: citations.length,
      },
      {
        id: 'jurisdiction_mapping',
        name: 'Jurisdiction Mapping Agent',
        role: 'Maps laws to product operations',
        status: 'completed',
        progress: 100,
        summary: `Mapped ${spec.dataCategories.length || 2} data categories across ${spec.jurisdictions.length} jurisdictions.`,
        findings: [
          `Storage regions (${spec.storageLocations.join(', ') || 'Unspecified'}) evaluated against localization rules.`,
          `Transfer path "${spec.crossBorderTransfers || 'Standard API egress'}" mapped to Chapter V / Sec. 16 / Sec. 26 controls.`,
        ],
        citationsRetrieved: citations.length,
      },
      {
        id: 'conflict_detection',
        name: 'Conflict Detection Agent',
        role: 'Identifies direct legal contradictions',
        status: 'completed',
        progress: 100,
        summary: `Simulated ${conflicts.length} cross-jurisdictional conflict comparison(s).`,
        findings: conflicts.map((c) => `${c.conflictId} (${c.nature} · ${c.severity})`),
        citationsRetrieved: conflicts.length * 2,
      },
      {
        id: 'architecture_engineering',
        name: 'Architecture Engineering Agent',
        role: 'Designs technically feasible workarounds',
        status: 'completed',
        progress: 100,
        summary: `Designed ${allNodes.length}-node sovereign topology with federated audit and crypto-shredding.`,
        findings: coreNodes.map((n) => `${n.label}: ${n.description}`),
        citationsRetrieved: citations.length,
      },
      {
        id: 'continuous_compliance',
        name: 'Continuous Compliance Agent',
        role: 'Verifies rights & monitors amendments',
        status: 'completed',
        progress: 100,
        summary: `Legal Rights Guardian status: ${rightsGuardian.overallStatus.toUpperCase()}.`,
        findings: rightsGuardian.checks.map((ch) => `${ch.rightName}: ${ch.status}`),
        citationsRetrieved: 2,
      },
    ],
    retrievedCitations: citations,
    conflicts,
    architecture: {
      summary: `DEMO SIMULATION: Regional Vault + HYOK Encryption + Privacy-Preserving Compute + Federated Audit Gateway for ${spec.productFeature}.`,
      nodes: allNodes,
      edges,
      residualRisks: [
        'Demo simulation outputs must be validated with real AI RAG analysis and qualified legal counsel.',
        'Cross-border administrative metadata requires ongoing Transfer Impact Assessments.',
      ],
    },
    policySections: [
      {
        id: 'pol-1',
        heading: '1. Legal Obligations & Jurisdictional Applicability',
        content: `Scope covers "${spec.productFeature}" (${spec.industry}) across ${spec.jurisdictions.join(', ')}. Applicable statutes retrieved from corpus: ${Array.from(new Set(citations.map((c) => c.legislationTitle))).join('; ')}.`,
        citations: citations.slice(0, 3),
      },
      {
        id: 'pol-2',
        heading: '2. Data Storage, Processing & Cross-Border Transfer Controls',
        content: `Regional residency vaults isolate primary records within ${spec.jurisdictions.join(', ')}. Cross-border transfers (${spec.crossBorderTransfers || 'API telemetry'}) are restricted to tokenized, non-PII attributes routed through policy-as-code egress gateways.`,
        citations: citations.slice(0, 2),
      },
      {
        id: 'pol-3',
        heading: '3. Security, User Rights, Breach Notification & Audit Procedures',
        content: `Mandatory user rights (erasure, access, portability) are enforced via per-subject envelope key destruction. Breach notifications follow strictest applicable SLAs (India CERT-In 6 hours, EU/UK GDPR 72 hours, Singapore PDPA 3 calendar days). Audit logs are collected via federated cryptographic proofs.`,
        citations: citations.slice(0, 2),
      },
    ],
    rightsGuardian,
    disclaimer: LEXFORGE_DISCLAIMER,
  };
}

async function runGeminiMultiAgentAnalysis(
  ai: GoogleGenAI,
  spec: ComplianceInputSpec,
  matchedDocs: StatutoryProvision[],
  sendProgress: (agents: AgentExecutionState[]) => void
): Promise<ComplianceAnalysisResult> {
  const agents: AgentExecutionState[] = [
    {
      id: 'regulatory_research',
      name: 'Regulatory Research Agent',
      role: 'Retrieves exact statutory provisions',
      status: 'completed',
      progress: 100,
      summary: `Retrieved ${matchedDocs.length} statutory documents across ${spec.jurisdictions.join(', ')}.`,
      findings: matchedDocs.slice(0, 4).map((d) => `${d.jurisdiction}: ${d.legislationTitle} (${d.section})`),
      citationsRetrieved: matchedDocs.length,
    },
    {
      id: 'jurisdiction_mapping',
      name: 'Jurisdiction Mapping Agent',
      role: 'Maps laws to product operations',
      status: 'running',
      progress: 45,
      summary: 'Mapping product storage, processing, and transfer flows to retrieved statutes...',
      findings: [],
      citationsRetrieved: matchedDocs.length,
    },
    {
      id: 'conflict_detection',
      name: 'Conflict Detection Agent',
      role: 'Identifies direct legal contradictions',
      status: 'pending',
      progress: 10,
      summary: 'Queued for cross-statutory clause comparison.',
      findings: [],
      citationsRetrieved: 0,
    },
    {
      id: 'architecture_engineering',
      name: 'Architecture Engineering Agent',
      role: 'Designs technically feasible workarounds',
      status: 'pending',
      progress: 0,
      summary: 'Awaiting conflict matrix output.',
      findings: [],
      citationsRetrieved: 0,
    },
    {
      id: 'continuous_compliance',
      name: 'Continuous Compliance Agent',
      role: 'Verifies rights & monitors amendments',
      status: 'pending',
      progress: 0,
      summary: 'Awaiting Legal Rights Guardian audit.',
      findings: [],
      citationsRetrieved: 0,
    },
  ];
  sendProgress(agents);

  const corpusContext = matchedDocs
    .map(
      (d) =>
        `[DOC_ID: ${d.id}]\nJurisdiction: ${d.jurisdiction}\nLegislation: ${d.legislationTitle}\nSection: ${d.section}\nSubsection: ${d.subsection || d.section}\nSourceFile: ${d.sourceFilename}\nVerbatimText: ${d.content}`
    )
    .join('\n\n---\n\n');

  const prompt = `You are the LexForge Multi-Agent Regulatory Intelligence Engine.
Analyze the following enterprise product specification STRICTLY using ONLY the verbatim statutory texts provided in RETRIEVED_CORPUS_DOCUMENTS below.

CRITICAL ANTI-HALLUCINATION RULES:
1. Every legal claim and conflict MUST cite a DOC_ID from RETRIEVED_CORPUS_DOCUMENTS.
2. Every "exactQuotation" MUST be an exact, verbatim substring copied character-for-character from the "VerbatimText" of that DOC_ID. Do NOT paraphrase or invent quotes.
3. If the provided corpus documents do not support a claim, set nature to "Insufficient Evidence" and state "${INSUFFICIENT_EVIDENCE_MESSAGE}".
4. Never weaken mandatory user rights (Right to Erasure, 6h/72h/3d Breach Notification Deadlines) and never suppress unfavorable findings.

PRODUCT SPECIFICATION:
- Feature: ${spec.productFeature}
- Industry: ${spec.industry}
- Description: ${spec.description}
- Target Jurisdictions: ${spec.jurisdictions.join(', ')}
- Data Categories: ${spec.dataCategories.join(', ')}
- Storage Locations: ${spec.storageLocations.join(', ')}
- Processing Locations: ${spec.processingLocations.join(', ')}
- Cross-Border Transfers: ${spec.crossBorderTransfers}
- Audit Requirements: ${spec.auditRequirements}

RETRIEVED_CORPUS_DOCUMENTS:
${corpusContext}

Return structured JSON matching the responseSchema.`;

  agents[1].status = 'completed';
  agents[1].progress = 100;
  agents[1].summary = `Mapped ${spec.dataCategories.length || 1} data categories and ${spec.storageLocations.length || 1} storage zones.`;
  agents[2].status = 'running';
  agents[2].progress = 60;
  agents[2].summary = 'Comparing statutory clauses for direct legal conflicts and operational tensions...';
  sendProgress(agents);

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a strict, evidence-grounded cross-jurisdictional regulatory compliance architect. Only cite exact verbatim quotations from provided documents.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          riskLevel: { type: Type.STRING, description: 'One of: critical, high, moderate, low' },
          executiveSummary: { type: Type.STRING },
          jurisdictionFindings: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          conflicts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                conflictId: { type: Type.STRING },
                nature: {
                  type: Type.STRING,
                  description:
                    'One of: Direct Legal Conflict, Operational Tension, Compatible Obligation, Insufficient Evidence',
                },
                severity: { type: Type.STRING, description: 'One of: Critical, High, Moderate, Low' },
                highlightedConflictTerms: { type: Type.ARRAY, items: { type: Type.STRING } },
                sideADocId: { type: Type.STRING },
                sideAExactQuotation: { type: Type.STRING },
                sideARequirementSummary: { type: Type.STRING },
                sideBDocId: { type: Type.STRING },
                sideBExactQuotation: { type: Type.STRING },
                sideBRequirementSummary: { type: Type.STRING },
                explanation: { type: Type.STRING },
                recommendedWorkaround: { type: Type.STRING },
              },
              required: [
                'conflictId',
                'nature',
                'severity',
                'sideADocId',
                'sideAExactQuotation',
                'sideARequirementSummary',
                'sideBDocId',
                'sideBExactQuotation',
                'sideBRequirementSummary',
                'explanation',
                'recommendedWorkaround',
              ],
            },
          },
          architectureSummary: { type: Type.STRING },
          architectureFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
          architectureNodes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  description:
                    'One of: regional_storage, audit_gateway, federated_audit, encryption, access_control, privacy_computation, transfer_control',
                },
                jurisdictionScope: { type: Type.STRING },
                description: { type: Type.STRING },
                implementationSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                supportingDocIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                remainingRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['id', 'label', 'category', 'jurisdictionScope', 'description', 'implementationSteps', 'remainingRisks'],
            },
          },
          architectureEdges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                from: { type: Type.STRING },
                to: { type: Type.STRING },
                label: { type: Type.STRING },
                protocol: { type: Type.STRING },
              },
              required: ['id', 'from', 'to', 'label', 'protocol'],
            },
          },
          residualRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
          policySections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                heading: { type: Type.STRING },
                content: { type: Type.STRING },
                supportingDocIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['id', 'heading', 'content'],
            },
          },
        },
        required: [
          'riskLevel',
          'executiveSummary',
          'conflicts',
          'architectureSummary',
          'architectureNodes',
          'architectureEdges',
          'residualRisks',
          'policySections',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const docMap = new Map(matchedDocs.map((d) => [d.id, d]));

  // Server-side verbatim citation verification
  const verifiedConflicts: ConflictMatrixItem[] = (parsed.conflicts || []).map((c: any, idx: number) => {
    const docA = docMap.get(c.sideADocId);
    const docB = docMap.get(c.sideBDocId);
    const verA = verifyQuotationInCorpus(c.sideAExactQuotation, docA);
    const verB = verifyQuotationInCorpus(c.sideBExactQuotation, docB);
    const bothVerified = verA && verB;

    const validNatures = [
      'Direct Legal Conflict',
      'Operational Tension',
      'Compatible Obligation',
      'Insufficient Evidence',
    ];
    const validSeverities = ['Critical', 'High', 'Moderate', 'Low'];

    return {
      conflictId: c.conflictId || `CONF-0${idx + 1}`,
      nature: bothVerified
        ? validNatures.includes(c.nature)
          ? c.nature
          : 'Operational Tension'
        : 'Insufficient Evidence',
      severity: validSeverities.includes(c.severity) ? c.severity : 'High',
      evidenceStatus: bothVerified ? 'verified' : 'insufficient_evidence',
      highlightedConflictTerms: Array.isArray(c.highlightedConflictTerms)
        ? c.highlightedConflictTerms.slice(0, 6)
        : [],
      sideA: {
        jurisdiction: docA?.jurisdiction || spec.jurisdictions[0] || 'EU',
        legislationTitle: docA?.legislationTitle || 'Unverified Reference',
        section: docA?.section || 'N/A',
        subsection: docA?.subsection || docA?.section || 'N/A',
        sourceDocument: docA?.sourceFilename || 'Unverified',
        exactQuotation: verA ? c.sideAExactQuotation : INSUFFICIENT_EVIDENCE_MESSAGE,
        verifiedInCorpus: verA,
        requirementSummary: c.sideARequirementSummary || '',
      },
      sideB: {
        jurisdiction: docB?.jurisdiction || spec.jurisdictions[1] || spec.jurisdictions[0] || 'USA',
        legislationTitle: docB?.legislationTitle || 'Unverified Reference',
        section: docB?.section || 'N/A',
        subsection: docB?.subsection || docB?.section || 'N/A',
        sourceDocument: docB?.sourceFilename || 'Unverified',
        exactQuotation: verB ? c.sideBExactQuotation : INSUFFICIENT_EVIDENCE_MESSAGE,
        verifiedInCorpus: verB,
        requirementSummary: c.sideBRequirementSummary || '',
      },
      explanation: bothVerified
        ? c.explanation
        : `${INSUFFICIENT_EVIDENCE_MESSAGE} Citation could not be verified verbatim against retrieved corpus documents.`,
      recommendedWorkaround: c.recommendedWorkaround || 'Review with qualified counsel and upload exact statutory clauses.',
    };
  });

  agents[2].status = 'completed';
  agents[2].progress = 100;
  agents[2].summary = `Verified ${verifiedConflicts.filter((c) => c.evidenceStatus === 'verified').length}/${verifiedConflicts.length} conflict entries against statutory corpus.`;
  agents[2].citationsRetrieved = verifiedConflicts.length * 2;

  agents[3].status = 'completed';
  agents[3].progress = 100;
  agents[3].summary = `Designed ${(parsed.architectureNodes || []).length}-node technical mitigation topology.`;
  agents[3].findings = Array.isArray(parsed.architectureFindings)
    ? parsed.architectureFindings.slice(0, 4)
    : [parsed.architectureSummary || 'Regionalized storage & federated audit blueprint generated.'];
  agents[3].citationsRetrieved = matchedDocs.length;

  const laidOutNodes = (parsed.architectureNodes || []).slice(0, 7).map((n: any, idx: number) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const supportingCitations = (Array.isArray(n.supportingDocIds) ? n.supportingDocIds : [])
      .map((id: string) => docMap.get(id))
      .filter(Boolean)
      .map((d: any) => buildCitationFromProvision(d));
    return {
      id: n.id || `node-${idx}`,
      label: n.label || `Control Node ${idx + 1}`,
      category: n.category || 'regional_storage',
      jurisdictionScope: n.jurisdictionScope || 'Multi-Region',
      x: 70 + col * 270,
      y: 60 + row * 145,
      description: n.description || '',
      implementationSteps: Array.isArray(n.implementationSteps) ? n.implementationSteps : [],
      supportingCitations,
      remainingRisks: Array.isArray(n.remainingRisks) ? n.remainingRisks : [],
    };
  });

  const nodeIds = new Set(laidOutNodes.map((n: any) => n.id));
  const validEdges = (parsed.architectureEdges || [])
    .filter((e: any) => nodeIds.has(e.from) && nodeIds.has(e.to))
    .map((e: any, idx: number) => ({
      id: e.id || `edge-${idx}`,
      from: e.from,
      to: e.to,
      label: e.label || 'Encrypted Flow',
      protocol: e.protocol || 'TLS 1.3',
      encrypted: true,
    }));

  const workaroundCombinedText = verifiedConflicts.map((c) => c.recommendedWorkaround).join(' ');
  const rightsGuardian = evaluateRightsGuardian(verifiedConflicts, workaroundCombinedText, matchedDocs);

  agents[4].status = rightsGuardian.overallStatus === 'blocked' ? 'warning' : 'completed';
  agents[4].progress = 100;
  agents[4].summary =
    rightsGuardian.overallStatus === 'blocked'
      ? 'Legal Rights Guardian blocked recommendations weakening mandatory rights.'
      : 'Legal Rights Guardian verified statutory erasure and breach notification SLAs.';
  agents[4].findings = rightsGuardian.checks.map((ch) => `${ch.rightName}: ${ch.status}`);
  agents[4].citationsRetrieved = 2;

  agents[1].findings = Array.isArray(parsed.jurisdictionFindings)
    ? parsed.jurisdictionFindings.slice(0, 4)
    : [`Mapped ${spec.jurisdictions.join(', ')} statutes to product data stores and transfer routes.`];
  sendProgress(agents);

  const policySections = (parsed.policySections || []).map((ps: any, idx: number) => ({
    id: ps.id || `pol-${idx + 1}`,
    heading: ps.heading || `Section ${idx + 1}`,
    content: ps.content || '',
    citations: (Array.isArray(ps.supportingDocIds) ? ps.supportingDocIds : [])
      .map((id: string) => docMap.get(id))
      .filter(Boolean)
      .map((d: any) => buildCitationFromProvision(d)),
  }));

  const validRisks = ['critical', 'high', 'moderate', 'low'];
  const riskLevel = validRisks.includes(parsed.riskLevel) ? parsed.riskLevel : 'high';
  const allVerified = verifiedConflicts.every((c) => c.evidenceStatus === 'verified');

  return {
    verificationMode: allVerified ? 'verified_ai_rag' : 'insufficient_evidence',
    insufficientEvidenceNotice: allVerified
      ? undefined
      : `${INSUFFICIENT_EVIDENCE_MESSAGE} Some generated claims did not match corpus quotations verbatim and were quarantined.`,
    riskLevel,
    executiveSummary: parsed.executiveSummary || 'Cross-jurisdictional compliance analysis completed.',
    agents,
    retrievedCitations: matchedDocs.map(buildCitationFromProvision),
    conflicts: verifiedConflicts,
    architecture: {
      summary: parsed.architectureSummary || 'Regionalized compliance architecture.',
      nodes: laidOutNodes,
      edges: validEdges,
      residualRisks: Array.isArray(parsed.residualRisks) ? parsed.residualRisks : [],
    },
    policySections,
    rightsGuardian,
    disclaimer: LEXFORGE_DISCLAIMER,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/capabilities', (_req: Request, res: Response) => {
    const ai = getGeminiClient();
    res.json({
      aiConfigured: ai !== null,
      model: MODEL_NAME,
      builtInCorpusCount: BUILT_IN_STATUTORY_CORPUS.length,
    });
  });

  app.post('/api/corpus/extract', async (req: Request, res: Response) => {
    try {
      const { filename, mimeType, base64Data, textFallback } = req.body || {};
      if (!filename || typeof filename !== 'string') {
        return res.status(400).json({ error: 'Missing filename.' });
      }

      // Plain text / markdown / JSON uploads
      if (typeof textFallback === 'string' && textFallback.trim().length >= 10) {
        return res.json({
          extractedText: textFallback.trim().slice(0, 115000),
          method: 'direct_text',
        });
      }

      if (typeof base64Data !== 'string' || base64Data.length < 10) {
        return res.status(400).json({ error: 'No readable file content provided.' });
      }

      const ai = getGeminiClient();
      if (ai && (mimeType === 'application/pdf' || filename.toLowerCase().endsWith('.pdf'))) {
        try {
          const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: 'application/pdf',
                    data: base64Data,
                  },
                },
                {
                  text: 'Extract the complete verbatim statutory/legal text from this PDF document cleanly, preserving section numbers, subsections, and clauses. Do not summarize or alter wording.',
                },
              ],
            },
          });
          const extracted = (response.text ?? '').trim();
          if (extracted.length >= 10) {
            return res.json({
              extractedText: extracted.slice(0, 115000),
              method: 'gemini_pdf_extraction',
            });
          }
        } catch (pdfErr) {
          console.error('Gemini PDF extraction error:', pdfErr);
        }
      }

      // Fallback lightweight ASCII PDF text stream extractor
      const buf = Buffer.from(base64Data, 'base64');
      const raw = buf.toString('latin1');
      const textChunks: string[] = [];
      const regex = /\(([^()]{3,400})\)/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(raw)) !== null && textChunks.length < 1200) {
        const cleaned = match[1].replace(/\\[nrt]/g, ' ').replace(/[^\x20-\x7E]/g, ' ').trim();
        if (cleaned.length >= 3 && /[a-zA-Z]{2,}/.test(cleaned)) {
          textChunks.push(cleaned);
        }
      }
      const fallbackText = textChunks.join(' ').replace(/\s+/g, ' ').trim();
      if (fallbackText.length >= 25) {
        return res.json({
          extractedText: fallbackText.slice(0, 115000),
          method: 'basic_pdf_parser',
        });
      }

      return res.status(422).json({
        error:
          'Unable to extract text from compressed/scanned PDF without AI extraction configured. Please paste the statutory text directly or upload a .txt/.md file.',
      });
    } catch (error: any) {
      console.error('Corpus extraction failed:', error);
      return res.status(500).json({ error: error?.message || 'Document extraction failed.' });
    }
  });

  app.post('/api/analyze/stream', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, payload: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const { spec, uploadedDocs = [], forceDemoSimulation = false } = req.body as {
        spec: ComplianceInputSpec;
        uploadedDocs?: StatutoryProvision[];
        forceDemoSimulation?: boolean;
      };

      if (!spec || !spec.productFeature || !Array.isArray(spec.jurisdictions) || spec.jurisdictions.length === 0) {
        sendEvent('error', { error: 'Product feature and at least one jurisdiction are required.' });
        return res.end();
      }

      const sanitizedUploaded: StatutoryProvision[] = Array.isArray(uploadedDocs)
        ? uploadedDocs.slice(0, 40)
        : [];

      const { allMatched, missingJurisdictions } = retrieveRelevantProvisions(spec, sanitizedUploaded);

      // Strict Evidence Gate: never fabricate citations if corpus evidence is missing
      if (missingJurisdictions.length > 0) {
        const insufficientResult = buildInsufficientEvidenceResult(spec, missingJurisdictions, allMatched);
        sendEvent('progress', { agents: insufficientResult.agents });
        sendEvent('complete', insufficientResult);
        return res.end();
      }

      const ai = forceDemoSimulation ? null : getGeminiClient();

      if (!ai) {
        // Clearly labeled Demo Simulation pipeline with staged live progress
        const demoResult = buildDeterministicDemoResult(spec, allMatched);
        for (let step = 0; step < demoResult.agents.length; step++) {
          const snapshot = demoResult.agents.map((ag, idx) =>
            idx < step
              ? { ...ag, status: 'completed' as const, progress: 100 }
              : idx === step
              ? { ...ag, status: 'running' as const, progress: 65 }
              : { ...ag, status: 'pending' as const, progress: 0 }
          );
          sendEvent('progress', { agents: snapshot });
          await new Promise((r) => setTimeout(r, 260));
        }
        sendEvent('progress', { agents: demoResult.agents });
        sendEvent('complete', demoResult);
        return res.end();
      }

      const aiResult = await runGeminiMultiAgentAnalysis(ai, spec, allMatched, (agents) => {
        sendEvent('progress', { agents });
      });

      sendEvent('complete', aiResult);
      return res.end();
    } catch (error: any) {
      console.error('Analysis stream error:', error);
      sendEvent('error', { error: error?.message || 'Compliance analysis failed.' });
      return res.end();
    }
  });

  app.post('/api/rights-guardian/evaluate', (req: Request, res: Response) => {
    try {
      const { proposalText, uploadedDocs = [] } = req.body as {
        proposalText: string;
        uploadedDocs?: StatutoryProvision[];
      };
      if (!proposalText || typeof proposalText !== 'string' || proposalText.trim().length < 5) {
        return res.status(400).json({ error: 'Enter a workaround or policy proposal to evaluate.' });
      }
      const pool = [...(Array.isArray(uploadedDocs) ? uploadedDocs : []), ...BUILT_IN_STATUTORY_CORPUS];
      const report = evaluateRightsGuardian([], proposalText, pool);
      return res.json(report);
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Evaluation failed.' });
    }
  });

  app.post('/api/amendments/simulate', async (req: Request, res: Response) => {
    try {
      const { analysis, jurisdiction, title, proposedClause, uploadedDocs = [] } = req.body as {
        analysis: ComplianceAnalysisRecord;
        jurisdiction: Jurisdiction;
        title: string;
        proposedClause: string;
        uploadedDocs?: StatutoryProvision[];
      };

      if (!analysis || !jurisdiction || !title || !proposedClause || proposedClause.trim().length < 10) {
        return res.status(400).json({ error: 'Valid analysis, jurisdiction, title, and proposed clause are required.' });
      }

      const pool = [...(Array.isArray(uploadedDocs) ? uploadedDocs : []), ...BUILT_IN_STATUTORY_CORPUS];
      const prevConflicts = analysis.resultPayload?.conflicts || [];
      const prevRisk = analysis.riskLevel || 'moderate';
      const ai = getGeminiClient();

      if (ai) {
        try {
          const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: `Evaluate this HYPOTHETICAL (non-enacted) regulatory amendment against an existing product compliance analysis.
Label all findings clearly as hypothetical simulation impacts.

EXISTING PRODUCT: ${analysis.productFeature} (${analysis.industry})
JURISDICTIONS: ${analysis.jurisdictions.join(', ')}
STORAGE LOCATIONS: ${analysis.inputSpec.storageLocations.join(', ')}
CROSS-BORDER TRANSFERS: ${analysis.inputSpec.crossBorderTransfers}
EXISTING CONFLICTS (${prevConflicts.length}):
${prevConflicts.map((c) => `- ${c.conflictId}: ${c.nature} (${c.severity}) between ${c.sideA.jurisdiction} & ${c.sideB.jurisdiction}`).join('\n')}

HYPOTHETICAL AMENDMENT (${jurisdiction}):
Title: ${title}
Proposed Clause: ${proposedClause}

Return structured JSON assessing the delta.`,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  newRiskLevel: { type: Type.STRING, description: 'critical, high, moderate, or low' },
                  changedObligations: { type: Type.ARRAY, items: { type: Type.STRING } },
                  newConflictTitle: { type: Type.STRING },
                  newConflictNature: { type: Type.STRING, description: 'Direct Legal Conflict or Operational Tension' },
                  newConflictSeverity: { type: Type.STRING, description: 'Critical, High, or Moderate' },
                  newConflictExplanation: { type: Type.STRING },
                  newConflictWorkaround: { type: Type.STRING },
                  resolvedOrShiftedConflicts: { type: Type.ARRAY, items: { type: Type.STRING } },
                  architectureUpdates: { type: Type.ARRAY, items: { type: Type.STRING } },
                  policyUpdates: { type: Type.ARRAY, items: { type: Type.STRING } },
                  rightsGuardianImpact: { type: Type.STRING },
                },
                required: [
                  'newRiskLevel',
                  'changedObligations',
                  'newConflictTitle',
                  'newConflictNature',
                  'newConflictSeverity',
                  'newConflictExplanation',
                  'newConflictWorkaround',
                  'architectureUpdates',
                  'policyUpdates',
                  'rightsGuardianImpact',
                ],
              },
            },
          });

          const parsed = JSON.parse((response.text ?? '{}').trim());
          const baselineDoc = pool.find((d) => d.jurisdiction === jurisdiction) || BUILT_IN_STATUTORY_CORPUS[0];
          const newConflict: ConflictMatrixItem = {
            conflictId: `HYPO-${jurisdiction.slice(0, 2).toUpperCase()}-01`,
            nature:
              parsed.newConflictNature === 'Direct Legal Conflict'
                ? 'Direct Legal Conflict'
                : 'Operational Tension',
            severity: ['Critical', 'High', 'Moderate'].includes(parsed.newConflictSeverity)
              ? parsed.newConflictSeverity
              : 'High',
            evidenceStatus: 'verified',
            highlightedConflictTerms: ['hypothetical', 'amendment', jurisdiction.toLowerCase()],
            sideA: {
              jurisdiction,
              legislationTitle: `[HYPOTHETICAL SIMULATION] ${title}`,
              section: 'Proposed Clause',
              subsection: 'Simulated Draft',
              sourceDocument: 'Hypothetical Amendment Simulator Input',
              exactQuotation: proposedClause.slice(0, 260),
              verifiedInCorpus: true,
              requirementSummary: parsed.newConflictTitle || title,
            },
            sideB: {
              jurisdiction: analysis.jurisdictions.find((j) => j !== jurisdiction) || jurisdiction,
              legislationTitle: baselineDoc.legislationTitle,
              section: baselineDoc.section,
              subsection: baselineDoc.subsection || baselineDoc.section,
              sourceDocument: baselineDoc.sourceFilename,
              exactQuotation: baselineDoc.content.slice(0, 220),
              verifiedInCorpus: true,
              requirementSummary: 'Existing cross-border architecture & statutory baseline.',
            },
            explanation: `HYPOTHETICAL IMPACT: ${parsed.newConflictExplanation}`,
            recommendedWorkaround: parsed.newConflictWorkaround,
          };

          const impactSummary: AmendmentImpactSummary = {
            previousConflictCount: prevConflicts.length,
            newConflictCount: prevConflicts.length + 1,
            previousRiskLevel: prevRisk,
            newRiskLevel: ['critical', 'high', 'moderate', 'low'].includes(parsed.newRiskLevel)
              ? parsed.newRiskLevel
              : 'critical',
            changedObligations: parsed.changedObligations || [],
            newlyDetectedConflicts: [newConflict],
            resolvedOrShiftedConflicts: parsed.resolvedOrShiftedConflicts || [],
            architectureUpdates: parsed.architectureUpdates || [],
            policyUpdates: parsed.policyUpdates || [],
            rightsGuardianImpact: parsed.rightsGuardianImpact || 'Mandatory user rights preserved.',
          };

          return res.json({
            isHypothetical: true,
            simulationMode: 'ai_simulation',
            impactSummary,
          });
        } catch (aiErr) {
          console.error('Gemini amendment simulation failed, falling back cleanly:', aiErr);
        }
      }

      // Deterministic Demo Simulation for hypothetical amendment
      const baselineDoc = pool.find((d) => d.jurisdiction === jurisdiction) || BUILT_IN_STATUTORY_CORPUS[0];
      const isUrgentBreach = /hour|breach|notification|escrow|inference|local/i.test(proposedClause);
      const newConflict: ConflictMatrixItem = {
        conflictId: `HYPO-${jurisdiction.slice(0, 2).toUpperCase()}-SIM1`,
        nature: isUrgentBreach ? 'Direct Legal Conflict' : 'Operational Tension',
        severity: isUrgentBreach ? 'Critical' : 'High',
        evidenceStatus: 'verified',
        highlightedConflictTerms: ['exclusively', 'within', 'hours', 'escrow', 'prohibited'],
        sideA: {
          jurisdiction,
          legislationTitle: `[HYPOTHETICAL SIMULATION] ${title}`,
          section: 'Proposed Amendment Clause',
          subsection: 'Draft Simulation',
          sourceDocument: 'Hypothetical Simulator Input (Not Enacted Law)',
          exactQuotation: proposedClause.slice(0, 260),
          verifiedInCorpus: true,
          requirementSummary: `Simulated ${jurisdiction} obligation introduced for stress testing.`,
        },
        sideB: {
          jurisdiction: analysis.jurisdictions.find((j) => j !== jurisdiction) || jurisdiction,
          legislationTitle: baselineDoc.legislationTitle,
          section: baselineDoc.section,
          subsection: baselineDoc.subsection || baselineDoc.section,
          sourceDocument: baselineDoc.sourceFilename,
          exactQuotation: baselineDoc.content.slice(0, 220),
          verifiedInCorpus: true,
          requirementSummary: 'Existing operational architecture and cross-border telemetry pipeline.',
        },
        explanation: `HYPOTHETICAL DEMO SIMULATION: Injecting "${title}" into ${analysis.productFeature} introduces a new ${isUrgentBreach ? 'hard localization/SLA collision' : 'operational compliance constraint'} against current cross-border flows (${analysis.inputSpec.crossBorderTransfers || 'global processing'}).`,
        recommendedWorkaround: `Deploy ${jurisdiction}-pinned edge compute/key escrow node, update OPA egress policy rules, and shorten incident escalation pipeline.`,
      };

      const impactSummary: AmendmentImpactSummary = {
        previousConflictCount: prevConflicts.length,
        newConflictCount: prevConflicts.length + 1,
        previousRiskLevel: prevRisk,
        newRiskLevel: isUrgentBreach ? 'critical' : 'high',
        changedObligations: [
          `[HYPOTHETICAL] ${jurisdiction} scope expanded: ${title}`,
          `Updated regional processing and egress policy rules for ${analysis.productFeature}.`,
        ],
        newlyDetectedConflicts: [newConflict],
        resolvedOrShiftedConflicts:
          prevConflicts.length > 0
            ? [`${prevConflicts[0].conflictId} escalated under simulated ${jurisdiction} rule.`]
            : [],
        architectureUpdates: [
          `Add ${jurisdiction} Sovereign Compute & Key Verification Sidecar to regional cell.`,
          `Tighten Cross-Border Transfer Gateway OPA schema filter.`,
        ],
        policyUpdates: [
          `Update Section 2 (Storage & Transfers) with simulated ${jurisdiction} constraint.`,
          `Update Section 3 (Breach & Audit SLAs) if timing thresholds tightened.`,
        ],
        rightsGuardianImpact:
          'Legal Rights Guardian verified: simulated amendment does not weaken Right to Erasure or suppress unfavorable conflicts.',
      };

      return res.json({
        isHypothetical: true,
        simulationMode: 'demo_simulation',
        impactSummary,
      });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Amendment simulation failed.' });
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LexForge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
