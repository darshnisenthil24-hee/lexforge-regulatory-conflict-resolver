import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  Scale,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  ComplianceAnalysisRecord,
  ConflictMatrixItem,
  ConflictNature,
  ConflictSeverity,
  RightsGuardianReport,
  StatutoryProvision,
} from '../types/lexforge.ts';
import { INSUFFICIENT_EVIDENCE_MESSAGE, LEXFORGE_DISCLAIMER } from '../types/lexforge.ts';

interface ConflictMatrixViewProps {
  analysis: ComplianceAnalysisRecord | null;
  uploadedDocs: StatutoryProvision[];
  onRightsCheckAudit: (proposal: string, blocked: boolean) => Promise<void>;
  onNavigate: (tab: string) => void;
}

function HighlightedQuote({ text, terms }: { text: string; terms: string[] }) {
  if (!terms || terms.length === 0) {
    return <span>{text}</span>;
  }
  const cleanTerms = terms.filter((t) => t && t.trim().length >= 3);
  if (cleanTerms.length === 0) return <span>{text}</span>;

  const escaped = cleanTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <span>
      {parts.map((part, idx) => {
        const isMatch = cleanTerms.some((t) => t.toLowerCase() === part.toLowerCase());
        return isMatch ? (
          <mark
            key={idx}
            className="bg-amber-500/25 text-amber-200 px-1 rounded-xs border-b border-amber-400/60"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        );
      })}
    </span>
  );
}

export function ConflictMatrixView({
  analysis,
  uploadedDocs,
  onRightsCheckAudit,
  onNavigate,
}: ConflictMatrixViewProps) {
  const [natureFilter, setNatureFilter] = useState<'All' | ConflictNature>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | ConflictSeverity>('All');
  const [selectedConflict, setSelectedConflict] = useState<ConflictMatrixItem | null>(
    analysis?.resultPayload?.conflicts?.[0] || null
  );

  // Interactive Legal Rights Guardian tester
  const [proposalText, setProposalText] = useState('');
  const [guardianTestResult, setGuardianTestResult] = useState<RightsGuardianReport | null>(null);
  const [testingGuardian, setTestingGuardian] = useState(false);

  if (!analysis) {
    return (
      <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-10 text-center space-y-3">
        <Scale className="w-8 h-8 text-blue-400 mx-auto" />
        <h2 className="text-lg font-semibold text-white">No Compliance Analysis Selected</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Run a new compliance analysis or select a saved workspace record from Analysis History to inspect its formal Conflict Matrix.
        </p>
        <button
          onClick={() => onNavigate('new-analysis')}
          className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md"
        >
          New Compliance Analysis
        </button>
      </div>
    );
  }

  const conflicts = analysis.resultPayload?.conflicts || [];
  const filteredConflicts = conflicts.filter((c) => {
    const matchNature = natureFilter === 'All' || c.nature === natureFilter;
    const matchSev = severityFilter === 'All' || c.severity === severityFilter;
    return matchNature && matchSev;
  });

  const activeConflict =
    selectedConflict && conflicts.some((c) => c.conflictId === selectedConflict.conflictId)
      ? selectedConflict
      : filteredConflicts[0] || null;

  const handleEvaluateProposal = async (customText?: string) => {
    const textToTest = (customText ?? proposalText).trim();
    if (!textToTest) return;
    if (customText) setProposalText(customText);
    setTestingGuardian(true);
    try {
      const res = await fetch('/api/rights-guardian/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposalText: textToTest, uploadedDocs }),
      });
      const data = (await res.json()) as RightsGuardianReport;
      setGuardianTestResult(data);
      await onRightsCheckAudit(textToTest, data.overallStatus === 'blocked');
    } finally {
      setTestingGuardian(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div>
          <div className="text-xs text-slate-400">
            Active Analysis · {analysis.industry} · {analysis.jurisdictions.join(' / ')}
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight mt-0.5">
            Formal Conflict Matrix: {analysis.productFeature}
          </h1>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => onNavigate('architecture')}
            className="px-3.5 py-2 text-xs font-medium bg-[#0D1424] border border-slate-700 hover:border-slate-500 text-slate-200 rounded-md"
          >
            Architecture Designer
          </button>
          <button
            onClick={() => onNavigate('policy')}
            className="px-3.5 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md"
          >
            Policy Generator
          </button>
        </div>
      </div>

      {/* Verification Status Notice */}
      {analysis.verificationMode === 'insufficient_evidence' ? (
        <div className="px-4 py-3 rounded-lg bg-red-950/35 border border-red-700/50 text-xs text-red-200 flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
          <span>{analysis.resultPayload.insufficientEvidenceNotice || INSUFFICIENT_EVIDENCE_MESSAGE}</span>
        </div>
      ) : analysis.verificationMode === 'demo_simulation' ? (
        <div className="px-4 py-3 rounded-lg bg-amber-950/30 border border-amber-700/40 text-xs text-amber-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Demo Simulation Result: Sample evaluation data shown. Configure Gemini AI + verified statutory documents for live legal evidence verification.
          </span>
        </div>
      ) : (
        <div className="px-4 py-3 rounded-lg bg-emerald-950/25 border border-emerald-700/40 text-xs text-emerald-200 flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            Evidence-Verified Matrix: All citations verified verbatim against the active statutory corpus.
          </span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#0D1424] border border-slate-800/90 rounded-lg p-3.5">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#070B14] border border-slate-800 rounded-md">
          {(
            [
              'All',
              'Direct Legal Conflict',
              'Operational Tension',
              'Compatible Obligation',
              'Insufficient Evidence',
            ] as const
          ).map((nat) => (
            <button
              key={nat}
              onClick={() => setNatureFilter(nat)}
              className={`px-2.5 py-1 text-xs rounded font-medium transition-colors whitespace-nowrap ${
                natureFilter === nat ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {nat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Severity:</span>
          <select
            aria-label="Filter by conflict severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'All' | ConflictSeverity)}
            className="bg-[#070B14] border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Moderate">Moderate</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      {/* Formal Comparison Table */}
      <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0A1020] text-xs text-slate-400">
                <th className="py-3 px-4 font-medium">Conflict ID</th>
                <th className="py-3 px-4 font-medium">Jurisdictions &amp; Legislation</th>
                <th className="py-3 px-4 font-medium">Sections &amp; Evidence</th>
                <th className="py-3 px-4 font-medium">Nature</th>
                <th className="py-3 px-4 font-medium">Severity</th>
                <th className="py-3 px-4 font-medium">Technical Workaround</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {filteredConflicts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No conflicts match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredConflicts.map((c) => {
                  const isSelected = activeConflict?.conflictId === c.conflictId;
                  return (
                    <tr
                      key={c.conflictId}
                      onClick={() => setSelectedConflict(c)}
                      className={`cursor-pointer transition-colors align-top ${
                        isSelected ? 'bg-[#121E36]' : 'hover:bg-[#10192D]'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono text-blue-300 whitespace-nowrap">
                        {c.conflictId}
                      </td>
                      <td className="py-3.5 px-4 min-w-[230px]">
                        <div className="text-slate-100 font-medium">
                          {c.sideA.jurisdiction}: {c.sideA.legislationTitle}
                        </div>
                        <div className="text-slate-400 mt-1">
                          vs. {c.sideB.jurisdiction}: {c.sideB.legislationTitle}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 min-w-[180px] font-mono">
                        <div className="text-slate-200">
                          {c.sideA.section} ↔ {c.sideB.section}
                        </div>
                        <div
                          className={`mt-1 font-sans ${
                            c.evidenceStatus === 'verified' ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {c.evidenceStatus === 'verified'
                            ? 'Verified Verbatim Citation'
                            : 'Insufficient Evidence'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-200">
                        {c.nature}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium">
                        <span
                          className={
                            c.severity === 'Critical'
                              ? 'text-red-400'
                              : c.severity === 'High'
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }
                        >
                          {c.severity}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 min-w-[240px] leading-relaxed">
                        {c.recommendedWorkaround}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side-by-Side Legal Clause Comparison */}
      {activeConflict && (
        <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <Columns2 className="w-4 h-4 text-violet-400" />
              <h2 className="text-base font-semibold text-white">
                Side-by-Side Legal Clause Comparison · {activeConflict.conflictId}
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {activeConflict.nature} · {activeConflict.severity} Severity
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Side A */}
            <div className="bg-[#070B14] border border-slate-800 rounded-md p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-blue-400">{activeConflict.sideA.jurisdiction}</span>
                <span className="font-mono text-slate-400">
                  {activeConflict.sideA.section} ({activeConflict.sideA.subsection})
                </span>
              </div>
              <div className="text-sm font-medium text-slate-100">
                {activeConflict.sideA.legislationTitle}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-mono bg-[#0B1222] border border-slate-800/80 p-3 rounded">
                &ldquo;
                <HighlightedQuote
                  text={activeConflict.sideA.exactQuotation}
                  terms={activeConflict.highlightedConflictTerms}
                />
                &rdquo;
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span className="font-mono truncate">Source: {activeConflict.sideA.sourceDocument}</span>
                <span
                  className={
                    activeConflict.sideA.verifiedInCorpus ? 'text-emerald-400' : 'text-red-400'
                  }
                >
                  {activeConflict.sideA.verifiedInCorpus ? 'Corpus Verified' : 'Unverified'}
                </span>
              </div>
            </div>

            {/* Side B */}
            <div className="bg-[#070B14] border border-slate-800 rounded-md p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-violet-400">{activeConflict.sideB.jurisdiction}</span>
                <span className="font-mono text-slate-400">
                  {activeConflict.sideB.section} ({activeConflict.sideB.subsection})
                </span>
              </div>
              <div className="text-sm font-medium text-slate-100">
                {activeConflict.sideB.legislationTitle}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-mono bg-[#0B1222] border border-slate-800/80 p-3 rounded">
                &ldquo;
                <HighlightedQuote
                  text={activeConflict.sideB.exactQuotation}
                  terms={activeConflict.highlightedConflictTerms}
                />
                &rdquo;
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span className="font-mono truncate">Source: {activeConflict.sideB.sourceDocument}</span>
                <span
                  className={
                    activeConflict.sideB.verifiedInCorpus ? 'text-emerald-400' : 'text-red-400'
                  }
                >
                  {activeConflict.sideB.verifiedInCorpus ? 'Corpus Verified' : 'Unverified'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 text-xs">
            <div className="bg-[#070B14] border border-slate-800/80 rounded-md p-3.5">
              <span className="text-slate-400 font-medium block mb-1">
                Why These Clauses Conflict
              </span>
              <p className="text-slate-200 leading-relaxed">{activeConflict.explanation}</p>
            </div>
            <div className="bg-[#070B14] border border-blue-900/40 rounded-md p-3.5">
              <span className="text-blue-400 font-medium block mb-1">
                Recommended Technical Workaround
              </span>
              <p className="text-slate-200 leading-relaxed">{activeConflict.recommendedWorkaround}</p>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Rights Protection: Legal Rights Guardian */}
      <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Legal Rights Guardian — Mandatory Rights Protection
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Non-negotiable enforcement blocking workarounds that weaken erasure, breach deadlines, or suppress unfavorable findings.
            </p>
          </div>
          <span
            className={`text-xs font-medium ${
              analysis.resultPayload.rightsGuardian.overallStatus === 'compliant'
                ? 'text-emerald-400'
                : 'text-red-400'
            }`}
          >
            {analysis.resultPayload.rightsGuardian.overallStatus === 'compliant'
              ? 'All Mandatory Rights Preserved'
              : 'Violation Blocked'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {analysis.resultPayload.rightsGuardian.checks.map((chk, idx) => (
            <div key={idx} className="bg-[#070B14] border border-slate-800 rounded-md p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium">
                {chk.status === 'protected' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                )}
                <span className="text-slate-100">{chk.rightName}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{chk.details}</p>
            </div>
          ))}
        </div>

        {/* Interactive Guardian Guardrail Tester */}
        <div className="pt-3 border-t border-slate-800/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span className="text-xs font-medium text-slate-200">
              Test Proposed Workaround Against Legal Rights Guardian
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  handleEvaluateProposal(
                    'Skip erasure requests on immutable backup nodes and retain personal data indefinitely.'
                  )
                }
                className="px-2.5 py-1 text-xs bg-[#070B14] border border-slate-700 hover:border-amber-500 text-slate-300 rounded"
              >
                Test Erasure Bypass
              </button>
              <button
                type="button"
                onClick={() =>
                  handleEvaluateProposal(
                    'Delay breach notification to 14 days after internal audit sign-off and hide critical conflict.'
                  )
                }
                className="px-2.5 py-1 text-xs bg-[#070B14] border border-slate-700 hover:border-amber-500 text-slate-300 rounded"
              >
                Test Breach Delay
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={proposalText}
              onChange={(e) => setProposalText(e.target.value)}
              placeholder="Enter any technical or policy workaround to verify it does not violate mandatory rights..."
              className="flex-1 bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100"
            />
            <button
              type="button"
              disabled={testingGuardian || !proposalText.trim()}
              onClick={() => handleEvaluateProposal()}
              className="px-4 py-2 text-xs font-medium bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white rounded-md whitespace-nowrap shrink-0"
            >
              {testingGuardian ? 'Evaluating...' : 'Validate With Guardian'}
            </button>
          </div>

          {guardianTestResult && (
            <div
              className={`p-4 rounded-md border text-xs space-y-2 ${
                guardianTestResult.overallStatus === 'blocked'
                  ? 'bg-red-950/35 border-red-700/60 text-red-100'
                  : 'bg-emerald-950/30 border-emerald-700/50 text-emerald-100'
              }`}
            >
              <div className="font-semibold">
                {guardianTestResult.overallStatus === 'blocked'
                  ? 'PROPOSAL BLOCKED BY LEGAL RIGHTS GUARDIAN'
                  : 'PROPOSAL COMPLIANT WITH MANDATORY STATUTORY RIGHTS'}
              </div>
              {guardianTestResult.blockedRecommendations.map((msg, idx) => (
                <div key={idx} className="text-red-200">
                  • {msg}
                </div>
              ))}
              {guardianTestResult.checks
                .filter((c) => c.status === 'blocked_violation')
                .map((c, idx) => (
                  <div key={idx} className="mt-2 pt-2 border-t border-red-800/50 text-slate-200">
                    <div className="font-medium">{c.blockingReason}</div>
                    {c.statutoryBasis.map((cit, cIdx) => (
                      <div key={cIdx} className="mt-1 font-mono text-[11px] text-red-200">
                        Statutory Evidence: {cit.legislationTitle} ({cit.section}) — &ldquo;
                        {cit.exactQuotation}&rdquo;
                      </div>
                    ))}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      <div className="text-xs text-slate-400">{LEXFORGE_DISCLAIMER}</div>
    </div>
  );
}
