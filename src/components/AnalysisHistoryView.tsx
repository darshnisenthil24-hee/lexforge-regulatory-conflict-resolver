import { useState } from 'react';
import { Download, History, ScrollText, Search, Trash2 } from 'lucide-react';
import type { AuditLogRecord, ComplianceAnalysisRecord } from '../types/lexforge.ts';
import { exportCompliancePdf } from '../utils/pdfExport.ts';

interface AnalysisHistoryViewProps {
  analyses: ComplianceAnalysisRecord[];
  auditLogs: AuditLogRecord[];
  onSelectAnalysis: (analysis: ComplianceAnalysisRecord, tab: string) => void;
  onDeleteAnalysis: (analysisId: string) => Promise<void>;
  onExportAudit: (analysisId: string, format: string) => Promise<void>;
}

export function AnalysisHistoryView({
  analyses,
  auditLogs,
  onSelectAnalysis,
  onDeleteAnalysis,
  onExportAudit,
}: AnalysisHistoryViewProps) {
  const [subTab, setSubTab] = useState<'analyses' | 'audit'>('analyses');
  const [search, setSearch] = useState('');

  const filteredAnalyses = analyses.filter((a) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      a.productFeature.toLowerCase().includes(q) ||
      a.industry.toLowerCase().includes(q) ||
      a.jurisdictions.some((j) => j.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Analysis History &amp; Audit Trail
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Persistent record of compliance engineering runs, verification statuses, and immutable workspace audit logs.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0D1424] border border-slate-800 rounded-md shrink-0">
          <button
            onClick={() => setSubTab('analyses')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors inline-flex items-center gap-1.5 ${
              subTab === 'analyses' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Analyses ({analyses.length})
          </button>
          <button
            onClick={() => setSubTab('audit')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors inline-flex items-center gap-1.5 ${
              subTab === 'audit' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            Audit Logs ({auditLogs.length})
          </button>
        </div>
      </div>

      {subTab === 'analyses' ? (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter history by feature, industry, or jurisdiction..."
              className="w-full bg-[#0D1424] border border-slate-800 rounded-md pl-9 pr-3 py-2 text-sm text-slate-100"
            />
          </div>

          <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0A1020] text-xs text-slate-400">
                    <th className="py-3 px-4 font-medium">Product Feature</th>
                    <th className="py-3 px-4 font-medium">Jurisdictions</th>
                    <th className="py-3 px-4 font-medium">Mode</th>
                    <th className="py-3 px-4 font-medium">Risk</th>
                    <th className="py-3 px-4 font-medium text-right">Date</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-xs">
                  {filteredAnalyses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No matching analysis records found.
                      </td>
                    </tr>
                  ) : (
                    filteredAnalyses.map((item) => (
                      <tr key={item.id} className="hover:bg-[#10192D] transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-100">{item.productFeature}</div>
                          <div className="text-slate-400 mt-0.5">{item.industry}</div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-300">
                          {item.jurisdictions.join(' · ')}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={
                              item.verificationMode === 'verified_ai_rag'
                                ? 'text-emerald-400'
                                : item.verificationMode === 'insufficient_evidence'
                                ? 'text-red-400'
                                : 'text-amber-300'
                            }
                          >
                            {item.verificationMode === 'verified_ai_rag'
                              ? 'Verified AI RAG'
                              : item.verificationMode === 'insufficient_evidence'
                              ? 'Insufficient Evidence'
                              : 'Demo Simulation'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 capitalize font-medium">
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
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-400">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => onSelectAnalysis(item, 'conflicts')}
                              className="px-2.5 py-1 bg-blue-600/20 border border-blue-500/40 text-blue-200 hover:bg-blue-600 hover:text-white rounded text-xs"
                            >
                              Inspect
                            </button>
                            <button
                              onClick={async () => {
                                exportCompliancePdf(item);
                                await onExportAudit(item.id, 'PDF');
                              }}
                              className="p-1.5 text-slate-400 hover:text-white border border-slate-800 rounded"
                              title="Export PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            {!item.id.startsWith('demo-') && (
                              <button
                                onClick={() => onDeleteAnalysis(item.id)}
                                className="p-1.5 text-slate-400 hover:text-red-400 border border-slate-800 rounded"
                                title="Delete record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg divide-y divide-slate-800/80">
          {auditLogs.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No audit log entries recorded yet. Run an analysis, upload a statute, or export a policy to create immutable audit events.
            </div>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <div>
                  <div className="font-medium text-slate-100">
                    {log.action} · <span className="font-mono text-blue-400">{log.targetType}</span>
                  </div>
                  <div className="text-slate-400 mt-0.5">{log.details}</div>
                </div>
                <div className="font-mono text-slate-500 tabular-nums shrink-0">
                  {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
