import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileSearch,
  Globe2,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import type {
  ComplianceAnalysisRecord,
  Jurisdiction,
  RegulatoryTimelineItem,
  StatutoryProvision,
} from '../types/lexforge.ts';
import { LEXFORGE_DISCLAIMER } from '../types/lexforge.ts';

interface OverviewDashboardProps {
  analyses: ComplianceAnalysisRecord[];
  corpus: StatutoryProvision[];
  timeline: RegulatoryTimelineItem[];
  onSelectAnalysis: (analysis: ComplianceAnalysisRecord, targetTab?: string) => void;
  onNavigate: (tab: string) => void;
}

const JURISDICTION_META: Record<
  Jurisdiction,
  {
    x: number;
    y: number;
    primaryLaw: string;
    breachSla: string;
    localization: string;
    focusStatute: string;
  }
> = {
  USA: {
    x: 185,
    y: 145,
    primaryLaw: 'CLOUD Act / CCPA-CPRA / HIPAA',
    breachSla: 'State-specific (30–45d) / HIPAA 60d',
    localization: 'Sectoral / Extraterritorial Compulsion',
    focusStatute: '18 U.S.C. § 2713 & Cal. Civ. Code § 1798.105',
  },
  UK: {
    x: 422,
    y: 102,
    primaryLaw: 'UK GDPR & DPA 2018 / IDTA',
    breachSla: '72 hours (ICO)',
    localization: 'Transfer Risk Assessment (TRA)',
    focusStatute: 'UK GDPR Art. 44, 46(2)(d) & Art. 33',
  },
  EU: {
    x: 468,
    y: 128,
    primaryLaw: 'GDPR 2016/679 & EU AI Act',
    breachSla: '72 hours (Supervisory Authority)',
    localization: 'Chapter V SCCs & Art. 48 MLAT Gate',
    focusStatute: 'GDPR Art. 17, 33, 44, 48 & AI Act Art. 10',
  },
  India: {
    x: 618,
    y: 192,
    primaryLaw: 'DPDP Act 2023 / RBI / CERT-In',
    breachSla: '6 hours (CERT-In)',
    localization: 'Exclusive Payment Data Storage in India',
    focusStatute: 'DPDP Sec. 12 & 16, RBI Para 2(i)',
  },
  Singapore: {
    x: 688,
    y: 238,
    primaryLaw: 'PDPA 2012 & MAS TRM',
    breachSla: '3 calendar days (PDPC)',
    localization: 'Comparable Protection Standard (Sec. 26)',
    focusStatute: 'PDPA Sec. 26, 26D & MAS TRM 9.1.4',
  },
};

export function OverviewDashboard({
  analyses,
  corpus,
  timeline,
  onSelectAnalysis,
  onNavigate,
}: OverviewDashboardProps) {
  const [selectedMapJur, setSelectedMapJur] = useState<Jurisdiction>('EU');
  const [timelineFilter, setTimelineFilter] = useState<'All' | Jurisdiction>('All');

  const totalAnalyses = analyses.length;
  const totalConflicts = analyses.reduce((sum, a) => sum + (a.conflictCount || 0), 0);
  const totalResolved = analyses.reduce((sum, a) => sum + (a.resolvedCount || 0), 0);
  const criticalCount = analyses.filter((a) => a.riskLevel === 'critical').length;
  const highCount = analyses.filter((a) => a.riskLevel === 'high').length;
  const moderateCount = analyses.filter((a) => a.riskLevel === 'moderate' || a.riskLevel === 'low').length;

  const conflictBreakdown = (['India', 'EU', 'USA', 'UK', 'Singapore'] as Jurisdiction[]).map(
    (jur) => {
      const relevant = analyses.filter((a) => a.jurisdictions.includes(jur));
      const directCount = relevant.reduce(
        (acc, a) =>
          acc +
          (a.resultPayload?.conflicts || []).filter(
            (c) =>
              (c.sideA.jurisdiction === jur || c.sideB.jurisdiction === jur) &&
              c.nature === 'Direct Legal Conflict'
          ).length,
        0
      );
      const tensionCount = relevant.reduce(
        (acc, a) =>
          acc +
          (a.resultPayload?.conflicts || []).filter(
            (c) =>
              (c.sideA.jurisdiction === jur || c.sideB.jurisdiction === jur) &&
              c.nature === 'Operational Tension'
          ).length,
        0
      );
      return { jur, directCount, tensionCount, docs: corpus.filter((d) => d.jurisdiction === jur).length };
    }
  );

  const maxBar = Math.max(1, ...conflictBreakdown.map((b) => b.directCount + b.tensionCount));

  const filteredTimeline =
    timelineFilter === 'All'
      ? timeline
      : timeline.filter((t) => t.jurisdiction === timelineFilter);

  const selectedJurMeta = JURISDICTION_META[selectedMapJur];
  const selectedJurDocs = corpus.filter((d) => d.jurisdiction === selectedMapJur);

  return (
    <div className="space-y-6">
      {/* Top Hero Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-2 border-b border-slate-800/80">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Regulatory Intelligence Overview
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Cross-jurisdictional statutory coverage, conflict resolution telemetry, and global compliance posture.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => onNavigate('library')}
            className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0D1424] border border-slate-700/80 hover:border-slate-500 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Upload Statute
          </button>
          <button
            onClick={() => onNavigate('new-analysis')}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            New Compliance Analysis
          </button>
        </div>
      </div>

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Compliance Analyses</span>
            <FileSearch className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-white tabular-nums font-display">
            {totalAnalyses}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {analyses.filter((a) => a.verificationMode === 'verified_ai_rag').length} AI-verified ·{' '}
            {analyses.filter((a) => a.verificationMode === 'demo_simulation').length} Demo simulations
          </p>
        </div>

        <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Regulations Reviewed</span>
            <Scale className="w-4 h-4 text-violet-400" />
          </div>
          <div className="mt-3 text-3xl font-semibold text-white tabular-nums font-display">
            {corpus.length}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            5 active jurisdictions · {corpus.filter((d) => d.sourceType === 'uploaded_document').length} uploaded docs
          </p>
        </div>

        <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Conflicts Detected &amp; Resolved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-white tabular-nums font-display">
              {totalResolved}
            </span>
            <span className="text-sm text-slate-400 tabular-nums">/ {totalConflicts} detected</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {totalConflicts > 0
              ? `${Math.round((totalResolved / totalConflicts) * 100)}% technical mitigation coverage`
              : 'Run an analysis to evaluate conflicts'}
          </p>
        </div>

        <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Compliance Risk Indicators</span>
            <ShieldAlert className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-3 flex items-center gap-4 text-sm font-medium tabular-nums">
            <span className="text-red-400">{criticalCount} Critical</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-400">{highCount} High</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">{moderateCount} Mod/Low</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Legal Rights Guardian active on all specifications
          </p>
        </div>
      </div>

      {/* Interactive Global Jurisdiction Map + Conflict Breakdown Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Global Map */}
        <div className="xl:col-span-8 bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-blue-400" />
                Interactive Global Jurisdiction Map
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Select a regulatory hub to inspect localization mandates, breach SLAs, and cross-border tension arcs.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#070B14] border border-slate-800 rounded-md">
              {(['USA', 'UK', 'EU', 'India', 'Singapore'] as Jurisdiction[]).map((j) => (
                <button
                  key={j}
                  onClick={() => setSelectedMapJur(j)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    selectedMapJur === j
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {j}
                </button>
              ))}
            </div>
          </div>

          <div className="relative bg-[#070B14] border border-slate-800/80 rounded-md overflow-hidden">
            <svg
              viewBox="0 0 840 340"
              className="w-full h-64 sm:h-72 select-none"
              role="img"
              aria-label="Global Regulatory Jurisdiction Map"
            >
              {/* Subtle latitude/longitude grid */}
              <g stroke="#111C33" strokeWidth="1">
                <line x1="0" y1="85" x2="840" y2="85" />
                <line x1="0" y1="170" x2="840" y2="170" />
                <line x1="0" y1="255" x2="840" y2="255" />
                <line x1="210" y1="0" x2="210" y2="340" />
                <line x1="420" y1="0" x2="420" y2="340" />
                <line x1="630" y1="0" x2="630" y2="340" />
              </g>

              {/* Stylized Continental Landmasses */}
              <g fill="#121E36" stroke="#1E2F50" strokeWidth="1">
                {/* North America */}
                <path d="M90,75 L235,68 L265,115 L220,175 L155,180 L115,135 Z" />
                {/* South America */}
                <path d="M210,195 L268,205 L285,260 L245,318 L215,280 Z" />
                {/* UK & Europe */}
                <path d="M405,78 L432,74 L434,108 L408,112 Z" />
                <path d="M442,72 L538,68 L548,132 L485,152 L442,140 Z" />
                {/* Africa */}
                <path d="M430,158 L525,156 L545,235 L495,295 L455,265 L425,205 Z" />
                {/* Middle East & Asia */}
                <path d="M542,95 L742,88 L762,175 L690,222 L620,218 L575,185 L540,145 Z" />
                {/* India peninsula emphasis */}
                <path d="M598,162 L642,162 L622,226 L600,198 Z" fill="#172746" />
                {/* SE Asia & Australia */}
                <path d="M675,225 L712,228 L705,252 L672,248 Z" />
                <path d="M688,262 L765,258 L775,305 L702,310 Z" />
              </g>

              {/* Cross-jurisdictional conflict arcs */}
              <g fill="none" strokeWidth="1.5" strokeDasharray="4 4">
                <path d="M 185 145 Q 325 65 468 128" stroke="#EF4444" strokeOpacity="0.65" />
                <path d="M 185 145 Q 400 35 618 192" stroke="#F59E0B" strokeOpacity="0.6" />
                <path d="M 468 128 Q 545 125 618 192" stroke="#3B82F6" strokeOpacity="0.7" />
                <path d="M 468 128 Q 585 148 688 238" stroke="#8B5CF6" strokeOpacity="0.65" />
                <path d="M 422 102 Q 445 110 468 128" stroke="#60A5FA" strokeOpacity="0.6" />
              </g>

              {/* Interactive Jurisdiction Nodes */}
              {(Object.entries(JURISDICTION_META) as [Jurisdiction, (typeof JURISDICTION_META)['EU']][]).map(
                ([jur, meta]) => {
                  const isSelected = jur === selectedMapJur;
                  return (
                    <g
                      key={jur}
                      transform={`translate(${meta.x}, ${meta.y})`}
                      onClick={() => setSelectedMapJur(jur)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle r="18" fill="#3B82F6" fillOpacity="0.18" stroke="#60A5FA" strokeWidth="1.2" />
                      )}
                      <circle
                        r={isSelected ? 7.5 : 5.5}
                        fill={isSelected ? '#3B82F6' : '#8B5CF6'}
                        stroke="#E2E8F0"
                        strokeWidth="1.4"
                      />
                      <text
                        x="12"
                        y="4"
                        fill={isSelected ? '#FFFFFF' : '#CBD5E1'}
                        fontSize="12"
                        fontWeight={isSelected ? '600' : '500'}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {jur}
                      </text>
                    </g>
                  );
                }
              )}
            </svg>
          </div>

          {/* Selected Jurisdiction Inspector Bar */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-800/80 text-xs">
            <div>
              <span className="text-slate-400 block">Primary Regulatory Regime</span>
              <span className="text-slate-100 font-medium mt-0.5 block">{selectedJurMeta.primaryLaw}</span>
              <span className="text-slate-400 font-mono mt-1 block">{selectedJurDocs.length} corpus statutes indexed</span>
            </div>
            <div>
              <span className="text-slate-400 block">Mandatory Breach Notification SLA</span>
              <span className="text-amber-300 font-medium mt-0.5 block">{selectedJurMeta.breachSla}</span>
              <span className="text-slate-400 mt-1 block">Enforced by Legal Rights Guardian</span>
            </div>
            <div>
              <span className="text-slate-400 block">Localization &amp; Transfer Posture</span>
              <span className="text-blue-300 font-medium mt-0.5 block">{selectedJurMeta.localization}</span>
              <span className="text-slate-400 font-mono mt-1 block truncate">{selectedJurMeta.focusStatute}</span>
            </div>
          </div>
        </div>

        {/* Jurisdiction Conflict Density Chart */}
        <div className="xl:col-span-4 bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">Conflicts by Jurisdiction</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Direct statutory contradictions vs. operational tensions across active analyses.
            </p>

            <div className="mt-6 space-y-4">
              {conflictBreakdown.map((item) => {
                const total = item.directCount + item.tensionCount;
                const directPct = Math.round((item.directCount / maxBar) * 100);
                const tensionPct = Math.round((item.tensionCount / maxBar) * 100);
                return (
                  <div key={item.jur} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">{item.jur}</span>
                      <span className="text-slate-400 tabular-nums font-mono">
                        {total} conflicts · {item.docs} laws
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-[#070B14] border border-slate-800 rounded-sm overflow-hidden flex">
                      <div
                        style={{ width: `${directPct}%` }}
                        className="bg-red-500/85 h-full transition-all"
                        title={`Direct Legal Conflicts: ${item.directCount}`}
                      />
                      <div
                        style={{ width: `${tensionPct}%` }}
                        className="bg-amber-500/80 h-full transition-all"
                        title={`Operational Tensions: ${item.tensionCount}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-red-500/85 rounded-xs inline-block" />
                Direct Conflict
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-amber-500/80 rounded-xs inline-block" />
                Operational Tension
              </span>
            </div>
            <button
              onClick={() => onNavigate('conflicts')}
              className="text-blue-400 hover:text-blue-300 font-medium inline-flex items-center gap-1"
            >
              Open Matrix <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Recent Analysis History & Regulatory Update Timeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-[#0D1424] border border-slate-800/90 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Recent Compliance Analyses</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Click any workspace record to inspect its conflict matrix, technical topology, or specification.
              </p>
            </div>
            <button
              onClick={() => onNavigate('history')}
              className="text-xs text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap"
            >
              View All
            </button>
          </div>

          {analyses.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-800 rounded-md">
              <p className="text-sm text-slate-300">No compliance analyses saved yet.</p>
              <button
                onClick={() => onNavigate('new-analysis')}
                className="mt-3 px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md"
              >
                Run First Analysis
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">Product Feature</th>
                    <th className="py-2.5 px-3 font-medium">Jurisdictions</th>
                    <th className="py-2.5 px-3 font-medium">Verification</th>
                    <th className="py-2.5 px-3 font-medium text-right">Conflicts</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {analyses.slice(0, 5).map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => onSelectAnalysis(item, 'conflicts')}
                      className="hover:bg-[#121C32] cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-3">
                        <div className="font-medium text-slate-100">{item.productFeature}</div>
                        <div className="text-slate-400 mt-0.5">{item.industry}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-300">
                        {item.jurisdictions.join(' · ')}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={
                            item.verificationMode === 'verified_ai_rag'
                              ? 'text-emerald-400 font-medium'
                              : item.verificationMode === 'insufficient_evidence'
                              ? 'text-red-400 font-medium'
                              : 'text-amber-300 font-medium'
                          }
                        >
                          {item.verificationMode === 'verified_ai_rag'
                            ? 'Verified AI RAG'
                            : item.verificationMode === 'insufficient_evidence'
                            ? 'Insufficient Evidence'
                            : 'Demo Simulation'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200">
                        {item.resolvedCount}/{item.conflictCount}
                      </td>
                      <td className="py-3 pl-3 text-right font-medium capitalize">
                        <span
                          className={
                            item.riskLevel === 'critical'
                              ? 'text-red-400'
                              : item.riskLevel === 'high'
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }
                        >
                          {item.riskLevel}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Regulatory Update Timeline */}
        <div className="xl:col-span-5 bg-[#0D1424] border border-slate-800/90 rounded-lg p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-white">Regulatory Update Timeline</h2>
            <select
              aria-label="Filter timeline by jurisdiction"
              value={timelineFilter}
              onChange={(e) => setTimelineFilter(e.target.value as 'All' | Jurisdiction)}
              className="bg-[#070B14] border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-200"
            >
              <option value="All">All Jurisdictions</option>
              <option value="India">India</option>
              <option value="EU">EU</option>
              <option value="USA">USA</option>
              <option value="UK">UK</option>
              <option value="Singapore">Singapore</option>
            </select>
          </div>

          <div className="space-y-4">
            {filteredTimeline.map((entry) => (
              <div
                key={entry.id}
                className="pb-3.5 border-b border-slate-800/70 last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono tabular-nums text-blue-400">{entry.date}</span>
                  <span>
                    {entry.jurisdiction} · {entry.category}
                  </span>
                </div>
                <div className="mt-1 text-sm font-medium text-slate-100">{entry.title}</div>
                <div className="mt-0.5 text-xs text-slate-400 leading-relaxed">{entry.impact}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Mandatory Disclaimer Footer */}
      <div className="flex items-start gap-2.5 text-xs text-slate-400 bg-[#0D1424] border border-slate-800/80 rounded-lg px-4 py-3">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span>{LEXFORGE_DISCLAIMER}</span>
      </div>
    </div>
  );
}
