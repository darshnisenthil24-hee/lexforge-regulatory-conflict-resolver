import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCheck,
  FileDown,
  ShieldCheck,
} from 'lucide-react';
import type { ComplianceAnalysisRecord } from '../types/lexforge.ts';
import { LEXFORGE_DISCLAIMER } from '../types/lexforge.ts';
import { exportCompliancePdf } from '../utils/pdfExport.ts';

interface PolicyGeneratorViewProps {
  analysis: ComplianceAnalysisRecord | null;
  onExportAudit: (analysisId: string, format: string) => Promise<void>;
  onNavigate: (tab: string) => void;
}

export function PolicyGeneratorView({
  analysis,
  onExportAudit,
  onNavigate,
}: PolicyGeneratorViewProps) {
  const [copied, setCopied] = useState(false);

  if (!analysis) {
    return (
      <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-10 text-center space-y-3">
        <FileCheck className="w-8 h-8 text-blue-400 mx-auto" />
        <h2 className="text-lg font-semibold text-white">No Compliance Specification Loaded</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Run an analysis or select a record from Analysis History to generate an exportable policy specification.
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

  const { inputSpec, resultPayload } = analysis;

  const fullMarkdown = [
    `# LEXFORGE COMPLIANCE SPECIFICATION`,
    `**Product Feature:** ${analysis.productFeature}`,
    `**Industry:** ${analysis.industry}`,
    `**Jurisdictions:** ${analysis.jurisdictions.join(', ')}`,
    `**Verification Status:** ${analysis.verificationMode.toUpperCase()}`,
    `**Risk Level:** ${analysis.riskLevel.toUpperCase()}`,
    '',
    `## Executive Summary`,
    resultPayload.executiveSummary,
    '',
    `## Operational Parameters`,
    `- **Data Categories:** ${inputSpec.dataCategories.join(', ')}`,
    `- **Storage Locations:** ${inputSpec.storageLocations.join(', ') || 'Regional Vaults'}`,
    `- **Processing Locations:** ${inputSpec.processingLocations.join(', ') || 'Regional Enclaves'}`,
    `- **Cross-Border Transfers:** ${inputSpec.crossBorderTransfers}`,
    `- **Audit Requirements:** ${inputSpec.auditRequirements}`,
    '',
    `## Generated Policy Controls`,
    ...resultPayload.policySections.flatMap((s) => [`### ${s.heading}`, s.content, '']),
    `## Technical Security, User Rights & Breach Procedures`,
    `- **Mandatory User Rights:** Right to erasure (GDPR Art. 17 / India DPDP Sec. 12 / CCPA § 1798.105) executed via per-subject cryptographic key destruction.`,
    `- **Breach Notification SLAs:** 6 hours (India CERT-In), 72 hours (EU/UK GDPR), 3 calendar days (Singapore PDPA).`,
    `- **Audit Controls:** Federated zero-PII cryptographic audit logs retained for 180+ days per regional mandates.`,
    '',
    `## Outstanding Residual Risks`,
    ...resultPayload.architecture.residualRisks.map((r) => `- ${r}`),
    '',
    `---`,
    `**DISCLAIMER:** ${LEXFORGE_DISCLAIMER}`,
  ].join('\n');

  const handleDownloadPdf = async () => {
    exportCompliancePdf(analysis);
    await onExportAudit(analysis.id, 'PDF');
  };

  const handleDownloadMarkdown = async () => {
    const blob = new Blob([fullMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lexforge-policy-${analysis.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
    await onExportAudit(analysis.id, 'Markdown');
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(fullMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div>
          <div className="text-xs text-slate-400">
            Compliance Engineering Specification · {analysis.jurisdictions.join(' · ')}
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight mt-0.5">
            Policy &amp; Specification Generator
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={handleCopy}
            className="px-3.5 py-2 text-xs font-medium bg-[#0D1424] border border-slate-700 hover:border-slate-500 text-slate-200 rounded-md inline-flex items-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Markdown'}
          </button>
          <button
            onClick={handleDownloadMarkdown}
            className="px-3.5 py-2 text-xs font-medium bg-[#0D1424] border border-slate-700 hover:border-slate-500 text-slate-200 rounded-md inline-flex items-center gap-1.5"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export .MD
          </button>
          <button
            onClick={handleDownloadPdf}
            className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF Report
          </button>
        </div>
      </div>

      {analysis.verificationMode === 'demo_simulation' && (
        <div className="px-4 py-3 rounded-lg bg-amber-950/30 border border-amber-700/40 text-xs text-amber-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Demo Simulation Policy Draft: Verify against live AI RAG and qualified counsel before production adoption.
          </span>
        </div>
      )}

      {/* Specification Document Body */}
      <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-6 space-y-6">
        {/* Spec Metadata Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-400 block">Product Feature</span>
            <span className="text-slate-100 font-medium mt-0.5 block">{analysis.productFeature}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Storage &amp; Processing</span>
            <span className="text-slate-100 font-medium mt-0.5 block">
              {inputSpec.storageLocations.join(', ') || 'Regional Vaults'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Cross-Border Mechanism</span>
            <span className="text-slate-100 font-medium mt-0.5 block">
              {inputSpec.crossBorderTransfers || 'Tokenized Regional Egress'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Rights Guardian Verification</span>
            <span className="text-emerald-400 font-medium mt-0.5 inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              {resultPayload.rightsGuardian.overallStatus === 'compliant'
                ? 'Mandatory Rights Enforced'
                : 'Remediation Required'}
            </span>
          </div>
        </div>

        {/* Dynamic Policy Sections */}
        <div className="space-y-5">
          {resultPayload.policySections.map((sec) => (
            <section
              key={sec.id}
              className="bg-[#070B14] border border-slate-800/80 rounded-md p-4 space-y-2.5"
            >
              <h2 className="text-sm font-semibold text-white">{sec.heading}</h2>
              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                {sec.content}
              </p>
              {sec.citations.length > 0 && (
                <div className="pt-2 border-t border-slate-800/70 space-y-1">
                  <span className="text-[11px] text-slate-400 font-medium block">
                    Verified Statutory Citations:
                  </span>
                  {sec.citations.map((c, idx) => (
                    <div key={idx} className="text-[11px] font-mono text-blue-300">
                      • [{c.jurisdiction}] {c.legislationTitle} ({c.section}) — {c.sourceDocument}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}

          {/* Standard Mandatory Technical Controls Block */}
          <section className="bg-[#070B14] border border-slate-800/80 rounded-md p-4 space-y-2.5">
            <h2 className="text-sm font-semibold text-white">
              Breach Notification Runbook, Audit Procedures &amp; Technical Controls
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-[#0D1424] border border-slate-800 rounded">
                <div className="font-medium text-blue-400">Breach Notification Timers</div>
                <p className="text-slate-300 mt-1 leading-relaxed">
                  India CERT-In: 6 hours · EU &amp; UK GDPR: 72 hours · Singapore PDPA: 3 calendar days.
                </p>
              </div>
              <div className="p-3 bg-[#0D1424] border border-slate-800 rounded">
                <div className="font-medium text-violet-400">Encryption &amp; Access Control</div>
                <p className="text-slate-300 mt-1 leading-relaxed">
                  TLS 1.3 mTLS in transit, AES-256-GCM envelope encryption, regional KMS / HYOK, strict RBAC.
                </p>
              </div>
              <div className="p-3 bg-[#0D1424] border border-slate-800 rounded">
                <div className="font-medium text-emerald-400">User Rights Automation</div>
                <p className="text-slate-300 mt-1 leading-relaxed">
                  DSAR verification + per-subject key crypto-shredding honoring statutory deletion without breaking audit logs.
                </p>
              </div>
            </div>
          </section>

          {/* Outstanding Risks */}
          <section className="bg-[#070B14] border border-slate-800/80 rounded-md p-4 space-y-2">
            <h2 className="text-sm font-semibold text-amber-300">
              Outstanding Residual Compliance Risks
            </h2>
            <ul className="space-y-1 text-xs text-slate-300">
              {resultPayload.architecture.residualRisks.map((risk, idx) => (
                <li key={idx}>• {risk}</li>
              ))}
            </ul>
          </section>
        </div>

        <div className="pt-4 border-t border-slate-800 text-xs text-slate-400">
          {LEXFORGE_DISCLAIMER}
        </div>
      </div>
    </div>
  );
}
