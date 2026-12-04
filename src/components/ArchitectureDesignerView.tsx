import { useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  Database,
  FileCheck2,
  Globe,
  KeyRound,
  Lock,
  Shield,
} from 'lucide-react';
import type { ArchitectureNode, ComplianceAnalysisRecord } from '../types/lexforge.ts';
import { INSUFFICIENT_EVIDENCE_MESSAGE, LEXFORGE_DISCLAIMER } from '../types/lexforge.ts';

interface ArchitectureDesignerViewProps {
  analysis: ComplianceAnalysisRecord | null;
  onNavigate: (tab: string) => void;
}

const CATEGORY_COLORS: Record<ArchitectureNode['category'], { border: string; fill: string; text: string }> = {
  regional_storage: { border: '#3B82F6', fill: '#0F1F3D', text: 'Regional Storage' },
  encryption: { border: '#8B5CF6', fill: '#1C1438', text: 'Encryption & Keys' },
  privacy_computation: { border: '#06B6D4', fill: '#0D2636', text: 'Privacy Compute' },
  transfer_control: { border: '#F59E0B', fill: '#2B1E0D', text: 'Transfer Control' },
  federated_audit: { border: '#10B981', fill: '#0C2921', text: 'Federated Audit' },
  audit_gateway: { border: '#10B981', fill: '#0C2921', text: 'Audit Gateway' },
  access_control: { border: '#6366F1', fill: '#16193B', text: 'Access Control' },
};

function CategoryIcon({ category }: { category: ArchitectureNode['category'] }) {
  switch (category) {
    case 'regional_storage':
      return <Database className="w-4 h-4 text-blue-400" />;
    case 'encryption':
      return <KeyRound className="w-4 h-4 text-violet-400" />;
    case 'privacy_computation':
      return <Cpu className="w-4 h-4 text-cyan-400" />;
    case 'transfer_control':
      return <Globe className="w-4 h-4 text-amber-400" />;
    case 'federated_audit':
    case 'audit_gateway':
      return <FileCheck2 className="w-4 h-4 text-emerald-400" />;
    default:
      return <Lock className="w-4 h-4 text-indigo-400" />;
  }
}

export function ArchitectureDesignerView({
  analysis,
  onNavigate,
}: ArchitectureDesignerViewProps) {
  const nodes = analysis?.resultPayload?.architecture?.nodes || [];
  const edges = analysis?.resultPayload?.architecture?.edges || [];
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(nodes[0]?.id || null);

  if (!analysis) {
    return (
      <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-10 text-center space-y-3">
        <Shield className="w-8 h-8 text-violet-400 mx-auto" />
        <h2 className="text-lg font-semibold text-white">No Technical Topology Loaded</h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Run a compliance analysis or open a saved record to explore its regional data-flow architecture and technical controls.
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

  const arch = analysis.resultPayload.architecture;
  const activeNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0] || null;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div>
          <div className="text-xs text-slate-400">
            Visual Technical Architecture · {analysis.productFeature}
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight mt-0.5">
            Cross-Jurisdictional Architecture Designer
          </h1>
          <p className="text-xs text-slate-300 mt-1">{arch.summary}</p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => onNavigate('policy')}
            className="px-3.5 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md"
          >
            Generate Compliance Policy
          </button>
          <button
            onClick={() => onNavigate('simulator')}
            className="px-3.5 py-2 text-xs font-medium bg-[#0D1424] border border-slate-700 hover:border-slate-500 text-slate-200 rounded-md"
          >
            Test Amendment Impact
          </button>
        </div>
      </div>

      {nodes.length === 0 ? (
        <div className="bg-[#0D1424] border border-red-700/50 rounded-lg p-8 text-center space-y-2">
          <AlertTriangle className="w-7 h-7 text-red-400 mx-auto" />
          <div className="text-sm font-semibold text-red-200">{INSUFFICIENT_EVIDENCE_MESSAGE}</div>
          <p className="text-xs text-slate-400">
            Upload verified statutory documents in Regulatory Library to unlock architecture synthesis.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Interactive SVG Topology Canvas */}
          <div className="xl:col-span-8 bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                Interactive Sovereign Data-Flow Diagram
              </h2>
              <span className="text-xs text-slate-400">
                Click any node to inspect implementation steps, legal citations &amp; risks
              </span>
            </div>

            <div className="bg-[#070B14] border border-slate-800 rounded-md overflow-x-auto">
              <svg
                viewBox="0 0 880 410"
                className="w-full min-w-[680px] h-[380px] select-none"
                role="img"
                aria-label="Cross-Jurisdictional Technical Architecture Diagram"
              >
                <defs>
                  <marker
                    id="arrow-blue"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#3B82F6" />
                  </marker>
                </defs>

                {/* Subtle Blueprint Grid */}
                <g stroke="#0F172A" strokeWidth="1">
                  {Array.from({ length: 18 }).map((_, i) => (
                    <line key={`v-${i}`} x1={i * 50} y1="0" x2={i * 50} y2="410" />
                  ))}
                  {Array.from({ length: 9 }).map((_, i) => (
                    <line key={`h-${i}`} x1="0" y1={i * 50} x2="880" y2={i * 50} />
                  ))}
                </g>

                {/* Edges */}
                {edges.map((edge) => {
                  const fromNode = nodeMap.get(edge.from);
                  const toNode = nodeMap.get(edge.to);
                  if (!fromNode || !toNode) return null;
                  const x1 = fromNode.x + 195;
                  const y1 = fromNode.y + 38;
                  const x2 = toNode.x;
                  const y2 = toNode.y + 38;
                  const midX = (x1 + x2) / 2;
                  const midY = (y1 + y2) / 2;
                  return (
                    <g key={edge.id}>
                      <path
                        d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                        fill="none"
                        stroke="#3B82F6"
                        strokeOpacity="0.65"
                        strokeWidth="1.6"
                        markerEnd="url(#arrow-blue)"
                      />
                      <rect
                        x={midX - 58}
                        y={midY - 11}
                        width="116"
                        height="18"
                        rx="3"
                        fill="#070B14"
                        stroke="#1E293B"
                      />
                      <text
                        x={midX}
                        y={midY + 1}
                        textAnchor="middle"
                        fill="#93C5FD"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {edge.protocol}
                      </text>
                    </g>
                  );
                })}

                {/* Nodes */}
                {nodes.map((node) => {
                  const style = CATEGORY_COLORS[node.category] || CATEGORY_COLORS.regional_storage;
                  const isSelected = activeNode?.id === node.id;
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x}, ${node.y})`}
                      onClick={() => setSelectedNodeId(node.id)}
                      className="cursor-pointer"
                    >
                      <rect
                        width="195"
                        height="76"
                        rx="6"
                        fill={style.fill}
                        stroke={isSelected ? '#FFFFFF' : style.border}
                        strokeWidth={isSelected ? '2' : '1.2'}
                      />
                      <text
                        x="12"
                        y="22"
                        fill="#94A3B8"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {style.text}
                      </text>
                      <text
                        x="12"
                        y="42"
                        fill="#F8FAFC"
                        fontSize="11.5"
                        fontWeight="600"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {node.label.length > 24 ? `${node.label.slice(0, 23)}…` : node.label}
                      </text>
                      <text
                        x="12"
                        y="60"
                        fill="#93C5FD"
                        fontSize="10"
                        fontFamily="Public Sans, sans-serif"
                      >
                        {node.jurisdictionScope}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Residual Risks */}
            <div className="pt-2 border-t border-slate-800/80">
              <h3 className="text-xs font-semibold text-amber-300 mb-2">
                Residual Architectural &amp; Legal Risks
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {arch.residualRisks.map((risk, idx) => (
                  <li key={idx}>• {risk}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Node Inspector */}
          <div className="xl:col-span-4 bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-4">
            {activeNode ? (
              <>
                <div className="flex items-start gap-2.5 pb-3 border-b border-slate-800/80">
                  <div className="p-2 bg-[#070B14] border border-slate-800 rounded-md">
                    <CategoryIcon category={activeNode.category} />
                  </div>
                  <div>
                    <div className="text-xs text-blue-400 font-mono">
                      {CATEGORY_COLORS[activeNode.category]?.text} · {activeNode.jurisdictionScope}
                    </div>
                    <h2 className="text-base font-semibold text-white mt-0.5">
                      {activeNode.label}
                    </h2>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{activeNode.description}</p>

                <div>
                  <h3 className="text-xs font-semibold text-slate-200 mb-2">
                    Engineering Implementation Steps
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {activeNode.implementationSteps.map((step, idx) => (
                      <li
                        key={idx}
                        className="bg-[#070B14] border border-slate-800/80 rounded p-2.5 leading-relaxed"
                      >
                        <span className="font-mono text-blue-400 mr-1.5">0{idx + 1}.</span>
                        {step}
                      </li>
                    ))}
                  </ul>
                </div>

                {activeNode.supportingCitations.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-slate-200 mb-2">
                      Supporting Legal Evidence
                    </h3>
                    <div className="space-y-2">
                      {activeNode.supportingCitations.map((cit, idx) => (
                        <div
                          key={idx}
                          className="bg-[#070B14] border border-slate-800 rounded p-2.5 text-[11px]"
                        >
                          <div className="font-medium text-emerald-400">
                            {cit.jurisdiction} · {cit.legislationTitle} ({cit.section})
                          </div>
                          <div className="font-mono text-slate-400 mt-1">
                            &ldquo;{cit.exactQuotation.slice(0, 140)}...&rdquo;
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeNode.remainingRisks.length > 0 && (
                  <div className="pt-2 border-t border-slate-800/80">
                    <h3 className="text-xs font-semibold text-amber-300 mb-1.5">
                      Node-Specific Residual Risks
                    </h3>
                    <ul className="space-y-1 text-xs text-slate-400">
                      {activeNode.remainingRisks.map((r, idx) => (
                        <li key={idx}>• {r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <div className="text-xs text-slate-400">Select a node on the diagram.</div>
            )}
          </div>
        </div>
      )}

      <div className="text-xs text-slate-400">{LEXFORGE_DISCLAIMER}</div>
    </div>
  );
}
