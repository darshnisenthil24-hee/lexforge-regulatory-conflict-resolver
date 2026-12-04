import { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AgentExecutionState,
  ComplianceAnalysisResult,
  ComplianceInputSpec,
  Jurisdiction,
  StatutoryProvision,
} from '../types/lexforge.ts';
import { INSUFFICIENT_EVIDENCE_MESSAGE, LEXFORGE_DISCLAIMER } from '../types/lexforge.ts';

interface ComplianceAnalysisViewProps {
  aiConfigured: boolean;
  defaultJurisdictions: Jurisdiction[];
  uploadedDocs: StatutoryProvision[];
  onAnalysisComplete: (spec: ComplianceInputSpec, result: ComplianceAnalysisResult) => Promise<void>;
  onOpenTab: (tab: string) => void;
}

const ALL_JURISDICTIONS: Jurisdiction[] = ['India', 'EU', 'USA', 'UK', 'Singapore'];

const DATA_CATEGORY_OPTIONS = [
  'PII / Identity Profiles',
  'Payment & Financial Credentials',
  'Special Category Health Data (PHI)',
  'Behavioral & Fraud Telemetry',
  'Biometric / Voice Recordings',
  'ICT Security & Audit Logs',
];

const INITIAL_AGENTS: AgentExecutionState[] = [
  {
    id: 'regulatory_research',
    name: 'Regulatory Research Agent',
    role: 'Retrieves exact statutory provisions from corpus',
    status: 'pending',
    progress: 0,
    summary: 'Waiting to query statutory library...',
    findings: [],
    citationsRetrieved: 0,
  },
  {
    id: 'jurisdiction_mapping',
    name: 'Jurisdiction Mapping Agent',
    role: 'Maps laws to product storage, processing, and transfers',
    status: 'pending',
    progress: 0,
    summary: 'Waiting for retrieved provisions...',
    findings: [],
    citationsRetrieved: 0,
  },
  {
    id: 'conflict_detection',
    name: 'Conflict Detection Agent',
    role: 'Identifies direct legal contradictions & tensions',
    status: 'pending',
    progress: 0,
    summary: 'Waiting for operational mapping...',
    findings: [],
    citationsRetrieved: 0,
  },
  {
    id: 'architecture_engineering',
    name: 'Architecture Engineering Agent',
    role: 'Designs technically feasible regional & encrypted workarounds',
    status: 'pending',
    progress: 0,
    summary: 'Waiting for conflict matrix...',
    findings: [],
    citationsRetrieved: 0,
  },
  {
    id: 'continuous_compliance',
    name: 'Continuous Compliance Agent',
    role: 'Verifies mandatory rights & monitors amendment impacts',
    status: 'pending',
    progress: 0,
    summary: 'Waiting for architecture blueprint...',
    findings: [],
    citationsRetrieved: 0,
  },
];

export function ComplianceAnalysisView({
  aiConfigured,
  defaultJurisdictions,
  uploadedDocs,
  onAnalysisComplete,
  onOpenTab,
}: ComplianceAnalysisViewProps) {
  const [productFeature, setProductFeature] = useState(
    'Cross-Border AI Fraud Scoring & Instant Payment Ledger'
  );
  const [industry, setIndustry] = useState('FinTech & Payments');
  const [description, setDescription] = useState(
    'Processes customer KYC profiles and payment instructions from India, EU, and Singapore through a centralized US ML fraud scoring cluster with 24-month audit logging.'
  );
  const [jurisdictions, setJurisdictions] = useState<Jurisdiction[]>(
    defaultJurisdictions.length > 0 ? defaultJurisdictions : ['India', 'EU', 'USA']
  );
  const [dataCategories, setDataCategories] = useState<string[]>([
    'PII / Identity Profiles',
    'Payment & Financial Credentials',
    'Behavioral & Fraud Telemetry',
  ]);
  const [storageLocations, setStorageLocations] = useState('USA (us-east-1), EU (eu-central-1)');
  const [processingLocations, setProcessingLocations] = useState(
    'USA (ML Fraud Engine), India (Mumbai Gateway)'
  );
  const [crossBorderTransfers, setCrossBorderTransfers] = useState(
    'Continuous streaming of transaction metadata and customer identifiers from India & EU to USA.'
  );
  const [auditRequirements, setAuditRequirements] = useState(
    'RBI System Audit Report, CERT-In 180-day ICT logs, GDPR Art. 30 audit trail, MAS TRM logs.'
  );
  const [corpusScope, setCorpusScope] = useState<'all_corpus' | 'uploaded_only'>('all_corpus');
  const [forceDemoSimulation, setForceDemoSimulation] = useState(!aiConfigured);

  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [agents, setAgents] = useState<AgentExecutionState[]>(INITIAL_AGENTS);
  const [latestResult, setLatestResult] = useState<ComplianceAnalysisResult | null>(null);

  const toggleJurisdiction = (jur: Jurisdiction) => {
    setJurisdictions((prev) =>
      prev.includes(jur) ? prev.filter((j) => j !== jur) : [...prev, jur]
    );
  };

  const toggleCategory = (cat: string) => {
    setDataCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const applyPreset = (preset: 'fintech' | 'healthcare' | 'saas') => {
    if (preset === 'fintech') {
      setProductFeature('Cross-Border AI Fraud Scoring & Instant Payment Ledger');
      setIndustry('FinTech & Payments');
      setDescription(
        'Real-time payment clearing with centralized US ML fraud telemetry, KYC onboarding, and 180-day security audit logging.'
      );
      setJurisdictions(['India', 'EU', 'USA', 'Singapore']);
      setDataCategories([
        'PII / Identity Profiles',
        'Payment & Financial Credentials',
        'Behavioral & Fraud Telemetry',
      ]);
      setStorageLocations('USA (us-east-1), EU (eu-central-1)');
      setProcessingLocations('USA (Fraud Cluster), Singapore (APAC Node)');
      setCrossBorderTransfers('Raw transaction payloads replicated from India and EU to USA.');
      setAuditRequirements('RBI System Audit Report, CERT-In 180-day logs, GDPR Art. 30, MAS TRM.');
    } else if (preset === 'healthcare') {
      setProductFeature('Clinical Triage AI & Patient Records Sync');
      setIndustry('Healthcare & Life Sciences');
      setDescription(
        'Ingests diagnostic audio notes and patient health histories from UK/EU clinics to fine-tune diagnostic triage models hosted in USA.'
      );
      setJurisdictions(['EU', 'UK', 'USA']);
      setDataCategories([
        'Special Category Health Data (PHI)',
        'PII / Identity Profiles',
        'Biometric / Voice Recordings',
      ]);
      setStorageLocations('EU (eu-west-1), USA (us-west-2)');
      setProcessingLocations('USA (GPU Fine-Tuning)');
      setCrossBorderTransfers('Nightly batch sync of clinical transcripts from EU/UK to USA.');
      setAuditRequirements('HIPAA 45 CFR § 164.312 audit controls, EU AI Act Art. 10 lineage.');
    } else {
      setProductFeature('Enterprise Workforce Analytics & Session Telemetry');
      setIndustry('Enterprise B2B SaaS');
      setDescription(
        'Collects employee behavioral usage telemetry, IP logs, and support transcripts across global subsidiaries for centralized US analytics.'
      );
      setJurisdictions(['EU', 'UK', 'USA', 'India']);
      setDataCategories(['PII / Identity Profiles', 'ICT Security & Audit Logs']);
      setStorageLocations('USA (us-east-1)');
      setProcessingLocations('USA (Analytics Warehouse)');
      setCrossBorderTransfers('Continuous telemetry ingestion from EU, UK, and India to USA.');
      setAuditRequirements('GDPR Art. 17 erasure pipeline, CERT-In 6h reporting, SOC 2 audit logs.');
    }
  };

  const handleRunAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!productFeature.trim()) {
      setErrorMsg('Please provide a product feature name.');
      return;
    }
    if (jurisdictions.length === 0) {
      setErrorMsg('Select at least one target jurisdiction.');
      return;
    }

    const spec: ComplianceInputSpec = {
      productFeature: productFeature.trim(),
      description: description.trim(),
      industry: industry.trim() || 'Enterprise Software',
      jurisdictions,
      dataCategories: dataCategories.length > 0 ? dataCategories : ['PII / Identity Profiles'],
      storageLocations: storageLocations
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      processingLocations: processingLocations
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      crossBorderTransfers: crossBorderTransfers.trim(),
      auditRequirements: auditRequirements.trim(),
      corpusScope,
    };

    setIsRunning(true);
    setLatestResult(null);
    setAgents(
      INITIAL_AGENTS.map((a, idx) =>
        idx === 0 ? { ...a, status: 'running', progress: 30, summary: 'Querying statutory corpus...' } : a
      )
    );

    try {
      const response = await fetch('/api/analyze/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spec,
          uploadedDocs,
          forceDemoSimulation: !aiConfigured || forceDemoSimulation,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Analysis endpoint failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalResult: ComplianceAnalysisResult | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          let eventType = 'message';
          let dataRaw = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) eventType = line.slice(7).trim();
            if (line.startsWith('data: ')) dataRaw = line.slice(6).trim();
          }
          if (!dataRaw) continue;
          const payload = JSON.parse(dataRaw);
          if (eventType === 'progress' && Array.isArray(payload.agents)) {
            setAgents(payload.agents);
          } else if (eventType === 'complete') {
            finalResult = payload as ComplianceAnalysisResult;
            setAgents(finalResult.agents);
            setLatestResult(finalResult);
          } else if (eventType === 'error') {
            throw new Error(payload.error || 'Analysis failed.');
          }
        }
      }

      if (finalResult) {
        await onAnalysisComplete(spec, finalResult);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to execute compliance analysis.');
      setAgents((prev) =>
        prev.map((a) => (a.status === 'running' ? { ...a, status: 'error' } : a))
      );
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            New Compliance Analysis &amp; Agent Control Room
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Specify product data flows to execute 5-agent RAG statutory research, conflict detection, and technical design.
          </p>
        </div>

        {/* Presets */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-400 mr-1">Load Scenario:</span>
          <button
            type="button"
            onClick={() => applyPreset('fintech')}
            className="px-3 py-1.5 text-xs font-medium bg-[#0D1424] border border-slate-700/80 hover:border-blue-500 text-slate-200 rounded-md transition-colors"
          >
            FinTech Rail
          </button>
          <button
            type="button"
            onClick={() => applyPreset('healthcare')}
            className="px-3 py-1.5 text-xs font-medium bg-[#0D1424] border border-slate-700/80 hover:border-blue-500 text-slate-200 rounded-md transition-colors"
          >
            Clinical AI
          </button>
          <button
            type="button"
            onClick={() => applyPreset('saas')}
            className="px-3 py-1.5 text-xs font-medium bg-[#0D1424] border border-slate-700/80 hover:border-blue-500 text-slate-200 rounded-md transition-colors"
          >
            B2B Telemetry
          </button>
        </div>
      </div>

      {/* Mode Banner */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 rounded-lg border text-xs ${
          aiConfigured && !forceDemoSimulation
            ? 'bg-emerald-950/25 border-emerald-700/40 text-emerald-200'
            : 'bg-amber-950/25 border-amber-700/40 text-amber-200'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {aiConfigured && !forceDemoSimulation ? (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span>
            {aiConfigured && !forceDemoSimulation
              ? 'Live AI + RAG Mode Active: Server-side Gemini model verifies every claim verbatim against retrieved statutory documents.'
              : 'Demo Simulation Mode: Results use deterministic corpus matching for evaluation. Simulated outputs are never presented as verified legal conclusions.'}
          </span>
        </div>
        {aiConfigured && (
          <div className="flex items-center gap-1 p-1 bg-[#070B14] border border-slate-800 rounded-md shrink-0">
            <button
              type="button"
              onClick={() => setForceDemoSimulation(false)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                !forceDemoSimulation ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Live AI RAG
            </button>
            <button
              type="button"
              onClick={() => setForceDemoSimulation(true)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                forceDemoSimulation ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Demo Simulation
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Product Specification Form */}
        <form
          onSubmit={handleRunAnalysis}
          className="xl:col-span-6 bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-white">Product &amp; Data Flow Specification</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Product Feature Name
              </label>
              <input
                type="text"
                value={productFeature}
                onChange={(e) => setProductFeature(e.target.value)}
                required
                className="w-full bg-[#070B14] border border-slate-700/80 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Industry</label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                required
                className="w-full bg-[#070B14] border border-slate-700/80 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Architecture &amp; Feature Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="w-full bg-[#070B14] border border-slate-700/80 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Target Jurisdictions */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Target Jurisdictions ({jurisdictions.length} selected)
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_JURISDICTIONS.map((jur) => {
                const active = jurisdictions.includes(jur);
                return (
                  <button
                    key={jur}
                    type="button"
                    onClick={() => toggleJurisdiction(jur)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      active
                        ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                        : 'bg-[#070B14] border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    {jur}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Data Categories */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Data Categories Processed
            </label>
            <div className="flex flex-wrap gap-2">
              {DATA_CATEGORY_OPTIONS.map((cat) => {
                const active = dataCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors ${
                      active
                        ? 'bg-violet-600/20 border-violet-500 text-violet-200'
                        : 'bg-[#070B14] border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Data Storage Locations
              </label>
              <input
                type="text"
                value={storageLocations}
                onChange={(e) => setStorageLocations(e.target.value)}
                placeholder="e.g. USA (us-east-1), EU (eu-central-1)"
                className="w-full bg-[#070B14] border border-slate-700/80 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Processing Locations
              </label>
              <input
                type="text"
                value={processingLocations}
                onChange={(e) => setProcessingLocations(e.target.value)}
                placeholder="e.g. USA ML Engine, Singapore"
                className="w-full bg-[#070B14] border border-slate-700/80 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Cross-Border Transfers
            </label>
            <input
              type="text"
              value={crossBorderTransfers}
              onChange={(e) => setCrossBorderTransfers(e.target.value)}
              className="w-full bg-[#070B14] border border-slate-700/80 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Audit &amp; Logging Requirements
            </label>
            <input
              type="text"
              value={auditRequirements}
              onChange={(e) => setAuditRequirements(e.target.value)}
              className="w-full bg-[#070B14] border border-slate-700/80 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Evidence Corpus Scope */}
          <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-slate-300 block">
                Legal Evidence Corpus Scope
              </span>
              <span className="text-xs text-slate-400">
                {corpusScope === 'uploaded_only'
                  ? `Restrict strictly to ${uploadedDocs.length} uploaded document(s).`
                  : 'Use built-in statutory corpus + uploaded documents.'}
              </span>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#070B14] border border-slate-800 rounded-md shrink-0">
              <button
                type="button"
                onClick={() => setCorpusScope('all_corpus')}
                className={`px-2.5 py-1 text-xs rounded font-medium ${
                  corpusScope === 'all_corpus'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All Verified Corpus
              </button>
              <button
                type="button"
                onClick={() => setCorpusScope('uploaded_only')}
                className={`px-2.5 py-1 text-xs rounded font-medium ${
                  corpusScope === 'uploaded_only'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Uploaded Only ({uploadedDocs.length})
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-950/40 border border-red-700/50 rounded-md text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isRunning}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors flex items-center justify-center gap-2"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Running 5-Agent Compliance Pipeline...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Run Multi-Agent Compliance Analysis
              </>
            )}
          </button>
        </form>

        {/* Right: Live AI Agent Control Room */}
        <div className="xl:col-span-6 space-y-5">
          <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-violet-400" />
                  Live AI Agent Control Room
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Five collaborating specialized agents with citation verification and Legal Rights Guardian gates.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {agents.filter((a) => a.status === 'completed').length}/5 Complete
              </span>
            </div>

            <div className="space-y-3.5">
              {agents.map((agent, idx) => (
                <div
                  key={agent.id}
                  className="bg-[#070B14] border border-slate-800/90 rounded-md p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-mono text-slate-500 tabular-nums">
                        0{idx + 1}
                      </span>
                      <Bot
                        className={`w-4 h-4 ${
                          agent.status === 'completed'
                            ? 'text-emerald-400'
                            : agent.status === 'running'
                            ? 'text-blue-400'
                            : agent.status === 'warning'
                            ? 'text-amber-400'
                            : 'text-slate-500'
                        }`}
                      />
                      <div>
                        <div className="text-sm font-medium text-slate-100">{agent.name}</div>
                        <div className="text-xs text-slate-400">{agent.role}</div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`text-xs font-medium capitalize ${
                          agent.status === 'completed'
                            ? 'text-emerald-400'
                            : agent.status === 'running'
                            ? 'text-blue-400'
                            : agent.status === 'warning'
                            ? 'text-amber-400'
                            : agent.status === 'error'
                            ? 'text-red-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {agent.status}
                      </span>
                      {agent.citationsRetrieved > 0 && (
                        <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                          {agent.citationsRetrieved} citations
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-2.5 h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${agent.progress}%` }}
                      className={`h-full transition-all duration-300 ${
                        agent.status === 'completed'
                          ? 'bg-emerald-500'
                          : agent.status === 'warning'
                          ? 'bg-amber-500'
                          : agent.status === 'error'
                          ? 'bg-red-500'
                          : 'bg-blue-500'
                      }`}
                    />
                  </div>

                  <p className="mt-2 text-xs text-slate-300">{agent.summary}</p>

                  {agent.findings.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-slate-400 border-t border-slate-800/80 pt-2">
                      {agent.findings.map((finding, fIdx) => (
                        <li key={fIdx} className="leading-relaxed">
                          • {finding}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Post-Run Summary & Quick Actions */}
          {latestResult && (
            <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    {latestResult.verificationMode === 'insufficient_evidence' ? (
                      <ShieldAlert className="w-5 h-5 text-red-400" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    )}
                    <h3 className="text-base font-semibold text-white">
                      {latestResult.verificationMode === 'insufficient_evidence'
                        ? INSUFFICIENT_EVIDENCE_MESSAGE
                        : latestResult.verificationMode === 'verified_ai_rag'
                        ? 'Verified Compliance Analysis Complete'
                        : 'Demo Simulation Analysis Complete'}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    {latestResult.executiveSummary}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  onClick={() => onOpenTab('conflicts')}
                  className="px-3.5 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors"
                >
                  Inspect Conflict Matrix ({latestResult.conflicts.length})
                </button>
                <button
                  onClick={() => onOpenTab('architecture')}
                  className="px-3.5 py-2 text-xs font-medium bg-[#070B14] border border-slate-700 hover:border-slate-500 text-slate-200 rounded-md transition-colors"
                >
                  View Architecture Diagram
                </button>
                <button
                  onClick={() => onOpenTab('policy')}
                  className="px-3.5 py-2 text-xs font-medium bg-[#070B14] border border-slate-700 hover:border-slate-500 text-slate-200 rounded-md transition-colors"
                >
                  Open Policy Specification
                </button>
              </div>
            </div>
          )}

          <div className="text-xs text-slate-400 px-1">{LEXFORGE_DISCLAIMER}</div>
        </div>
      </div>
    </div>
  );
}
