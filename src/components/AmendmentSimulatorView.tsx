import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FlaskConical,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { HYPOTHETICAL_AMENDMENT_PRESETS } from '../data/demoData.ts';
import type {
  AmendmentImpactSummary,
  ComplianceAnalysisRecord,
  Jurisdiction,
  SimulatedAmendmentRecord,
  StatutoryProvision,
} from '../types/lexforge.ts';
import { LEXFORGE_DISCLAIMER } from '../types/lexforge.ts';

interface AmendmentSimulatorViewProps {
  analyses: ComplianceAnalysisRecord[];
  activeAnalysis: ComplianceAnalysisRecord | null;
  amendments: SimulatedAmendmentRecord[];
  uploadedDocs: StatutoryProvision[];
  onSaveAmendment: (
    amendment: Omit<SimulatedAmendmentRecord, 'id' | 'userId' | 'createdAt'>
  ) => Promise<SimulatedAmendmentRecord>;
}

const JURISDICTIONS: Jurisdiction[] = ['India', 'EU', 'USA', 'UK', 'Singapore'];

export function AmendmentSimulatorView({
  analyses,
  activeAnalysis,
  amendments,
  uploadedDocs,
  onSaveAmendment,
}: AmendmentSimulatorViewProps) {
  const [targetAnalysisId, setTargetAnalysisId] = useState(
    activeAnalysis?.id || analyses[0]?.id || ''
  );
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>('India');
  const [title, setTitle] = useState(HYPOTHETICAL_AMENDMENT_PRESETS[0].title);
  const [proposedClause, setProposedClause] = useState(
    HYPOTHETICAL_AMENDMENT_PRESETS[0].proposedClause
  );
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestAmendment, setLatestAmendment] = useState<SimulatedAmendmentRecord | null>(
    amendments[0] || null
  );

  const selectedAnalysis =
    analyses.find((a) => a.id === targetAnalysisId) || activeAnalysis || analyses[0] || null;

  const handleApplyPreset = (presetId: string) => {
    const preset = HYPOTHETICAL_AMENDMENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setJurisdiction(preset.jurisdiction);
    setTitle(preset.title);
    setProposedClause(preset.proposedClause);
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedAnalysis) {
      setErrorMsg('Select an existing compliance analysis first.');
      return;
    }
    if (!title.trim() || proposedClause.trim().length < 10) {
      setErrorMsg('Provide a hypothetical amendment title and clause text.');
      return;
    }

    setRunning(true);
    try {
      const res = await fetch('/api/amendments/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis: selectedAnalysis,
          jurisdiction,
          title: title.trim(),
          proposedClause: proposedClause.trim(),
          uploadedDocs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Simulation failed.');
      }

      const saved = await onSaveAmendment({
        analysisId: selectedAnalysis.id,
        jurisdiction,
        title: title.trim(),
        proposedClause: proposedClause.trim(),
        isHypothetical: true,
        simulationMode: data.simulationMode,
        impactSummary: data.impactSummary as AmendmentImpactSummary,
      });
      setLatestAmendment(saved);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to run amendment simulation.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight flex items-center gap-2">
            <Clock className="w-5 h-5 text-violet-400" />
            Regulatory Amendment Simulator — Time Machine
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Inject hypothetical legal amendments to stress-test existing specifications, detect new conflicts, and preview updated architecture.
          </p>
        </div>
      </div>

      {/* Mandatory Hypothetical Warning Banner */}
      <div className="px-4 py-3 rounded-lg bg-violet-950/35 border border-violet-600/50 text-xs text-violet-100 flex items-center gap-2.5">
        <FlaskConical className="w-4 h-4 text-violet-300 shrink-0" />
        <span>
          <strong>HYPOTHETICAL SIMULATION ONLY:</strong> Amendments evaluated in this workspace are simulated stress-test scenarios, never enacted or binding law.
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Input Form */}
        <form
          onSubmit={handleSimulate}
          className="xl:col-span-5 bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Inject Hypothetical Clause</h2>
            <select
              aria-label="Load hypothetical preset"
              onChange={(e) => handleApplyPreset(e.target.value)}
              defaultValue={HYPOTHETICAL_AMENDMENT_PRESETS[0].id}
              className="bg-[#070B14] border border-slate-700 rounded-md px-2.5 py-1 text-xs text-slate-200 max-w-[200px]"
            >
              {HYPOTHETICAL_AMENDMENT_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.jurisdiction}: {p.title.slice(0, 28)}...
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Target Compliance Analysis
            </label>
            <select
              value={selectedAnalysis?.id || ''}
              onChange={(e) => setTargetAnalysisId(e.target.value)}
              className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100"
            >
              {analyses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.productFeature} ({a.jurisdictions.join(', ')})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Amendment Jurisdiction
            </label>
            <div className="flex flex-wrap gap-1.5">
              {JURISDICTIONS.map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => setJurisdiction(j)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                    jurisdiction === j
                      ? 'bg-violet-600/25 border-violet-500 text-violet-100'
                      : 'bg-[#070B14] border-slate-800 text-slate-400'
                  }`}
                >
                  {j}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Simulated Amendment Title (Hypothetical)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Proposed Statutory Text
            </label>
            <textarea
              rows={5}
              value={proposedClause}
              onChange={(e) => setProposedClause(e.target.value)}
              required
              className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-xs text-slate-100 font-mono leading-relaxed"
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-950/40 border border-red-700/50 rounded-md text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={running || !selectedAnalysis}
            className="w-full py-2.5 px-4 bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors flex items-center justify-center gap-2"
          >
            {running ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Re-evaluating Specifications...
              </>
            ) : (
              <>
                <FlaskConical className="w-4 h-4" />
                Run Hypothetical Amendment Simulation
              </>
            )}
          </button>
        </form>

        {/* Right: Regulatory Time Machine Comparison */}
        <div className="xl:col-span-7 space-y-5">
          {latestAmendment ? (
            <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-800/80">
                <div>
                  <span className="text-xs font-mono text-violet-300">
                    HYPOTHETICAL SIMULATION · {latestAmendment.jurisdiction} ·{' '}
                    {latestAmendment.simulationMode === 'ai_simulation'
                      ? 'AI Evaluation'
                      : 'Demo Simulation'}
                  </span>
                  <h2 className="text-base font-semibold text-white mt-0.5">
                    {latestAmendment.title}
                  </h2>
                </div>
              </div>

              {/* Old vs New Delta Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#070B14] border border-slate-800 rounded-md p-4">
                  <div className="text-xs text-slate-400">Baseline (Before Amendment)</div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-slate-200 font-mono tabular-nums">
                      {latestAmendment.impactSummary.previousConflictCount} Conflicts
                    </span>
                    <span className="capitalize font-medium text-amber-300">
                      Risk: {latestAmendment.impactSummary.previousRiskLevel}
                    </span>
                  </div>
                </div>
                <div className="bg-[#070B14] border border-violet-700/50 rounded-md p-4">
                  <div className="text-xs text-violet-300">Simulated Future State (After)</div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-white font-mono tabular-nums flex items-center gap-1.5">
                      {latestAmendment.impactSummary.previousConflictCount}{' '}
                      <ArrowRight className="w-3.5 h-3.5 text-violet-400" />{' '}
                      {latestAmendment.impactSummary.newConflictCount} Conflicts
                    </span>
                    <span className="capitalize font-medium text-red-400">
                      Risk: {latestAmendment.impactSummary.newRiskLevel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Changed Obligations */}
              <div className="bg-[#070B14] border border-slate-800/80 rounded-md p-4 space-y-2">
                <h3 className="text-xs font-semibold text-slate-200">Changed Obligations</h3>
                <ul className="space-y-1 text-xs text-slate-300">
                  {latestAmendment.impactSummary.changedObligations.map((ob, i) => (
                    <li key={i}>• {ob}</li>
                  ))}
                </ul>
              </div>

              {/* Newly Detected Conflicts */}
              {latestAmendment.impactSummary.newlyDetectedConflicts.map((nc) => (
                <div
                  key={nc.conflictId}
                  className="bg-[#070B14] border border-red-800/50 rounded-md p-4 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-red-300 font-semibold">
                      NEW SIMULATED CONFLICT · {nc.conflictId}
                    </span>
                    <span className="text-amber-300">
                      {nc.nature} · {nc.severity}
                    </span>
                  </div>
                  <p className="text-slate-200 leading-relaxed">{nc.explanation}</p>
                  <p className="text-blue-300 leading-relaxed">
                    <strong>Updated Workaround:</strong> {nc.recommendedWorkaround}
                  </p>
                </div>
              ))}

              {/* Updated Architecture & Policy */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-[#070B14] border border-slate-800/80 rounded-md p-3.5 space-y-1.5">
                  <div className="font-semibold text-blue-400">Updated Architecture Steps</div>
                  {latestAmendment.impactSummary.architectureUpdates.map((u, i) => (
                    <div key={i} className="text-slate-300">
                      • {u}
                    </div>
                  ))}
                </div>
                <div className="bg-[#070B14] border border-slate-800/80 rounded-md p-3.5 space-y-1.5">
                  <div className="font-semibold text-violet-400">Updated Policy Clauses</div>
                  {latestAmendment.impactSummary.policyUpdates.map((u, i) => (
                    <div key={i} className="text-slate-300">
                      • {u}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-emerald-300 pt-1">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{latestAmendment.impactSummary.rightsGuardianImpact}</span>
              </div>
            </div>
          ) : (
            <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-10 text-center space-y-2">
              <AlertTriangle className="w-7 h-7 text-violet-400 mx-auto" />
              <div className="text-sm font-semibold text-white">
                Regulatory Time Machine Ready
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Select a baseline analysis and inject a hypothetical statutory amendment on the left to compute before-and-after conflict, architecture, and policy deltas.
              </p>
            </div>
          )}

          {/* Saved Amendment History */}
          {amendments.length > 0 && (
            <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Previous Hypothetical Simulations ({amendments.length})
              </h3>
              <div className="divide-y divide-slate-800/80">
                {amendments.map((amd) => (
                  <button
                    key={amd.id}
                    onClick={() => setLatestAmendment(amd)}
                    className="w-full text-left py-2.5 flex items-center justify-between gap-3 hover:bg-[#10192D] px-2 rounded transition-colors text-xs"
                  >
                    <div>
                      <div className="text-slate-100 font-medium">{amd.title}</div>
                      <div className="text-slate-400 mt-0.5">
                        {amd.jurisdiction} · Hypothetical ·{' '}
                        {new Date(amd.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <span className="font-mono text-violet-300 shrink-0">
                      +{amd.impactSummary.newConflictCount - amd.impactSummary.previousConflictCount}{' '}
                      conflict
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="text-xs text-slate-400">{LEXFORGE_DISCLAIMER}</div>
    </div>
  );
}
