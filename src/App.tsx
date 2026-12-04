import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Activity,
  BookOpen,
  Clock,
  FileCheck,
  History,
  LayoutDashboard,
  LogIn,
  Menu,
  Network,
  PlusCircle,
  Scale,
  Settings,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AmendmentSimulatorView } from './components/AmendmentSimulatorView.tsx';
import { AnalysisHistoryView } from './components/AnalysisHistoryView.tsx';
import { ArchitectureDesignerView } from './components/ArchitectureDesignerView.tsx';
import { ComplianceAnalysisView } from './components/ComplianceAnalysisView.tsx';
import { ConflictMatrixView } from './components/ConflictMatrixView.tsx';
import { LexForgeLogo } from './components/LexForgeLogo.tsx';
import { OverviewDashboard } from './components/OverviewDashboard.tsx';
import { PolicyGeneratorView } from './components/PolicyGeneratorView.tsx';
import { RegulatoryLibraryView } from './components/RegulatoryLibraryView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { REGULATORY_TIMELINE, SAMPLE_DEMO_ANALYSES } from './data/demoData.ts';
import { BUILT_IN_STATUTORY_CORPUS } from './data/statutoryCorpus.ts';
import {
  appendAuditLog,
  auth,
  deleteComplianceAnalysis,
  deleteCorpusDocument,
  ensureUserProfile,
  fetchAuditLogs,
  fetchUserAmendments,
  fetchUserAnalyses,
  fetchUserCorpusDocuments,
  saveComplianceAnalysis,
  saveCorpusDocument,
  saveSimulatedAmendment,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
  updateUserProfileSettings,
} from './lib/firebase.ts';
import type {
  AuditLogRecord,
  ComplianceAnalysisRecord,
  ComplianceAnalysisResult,
  ComplianceInputSpec,
  Jurisdiction,
  SimulatedAmendmentRecord,
  StatutoryProvision,
} from './types/lexforge.ts';

type NavTab =
  | 'overview'
  | 'new-analysis'
  | 'library'
  | 'conflicts'
  | 'architecture'
  | 'policy'
  | 'simulator'
  | 'history'
  | 'settings';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'new-analysis', label: 'New Compliance Analysis', icon: PlusCircle },
  { id: 'library', label: 'Regulatory Library', icon: BookOpen },
  { id: 'conflicts', label: 'Conflict Matrix', icon: Scale },
  { id: 'architecture', label: 'Architecture Designer', icon: Network },
  { id: 'policy', label: 'Policy Generator', icon: FileCheck },
  { id: 'simulator', label: 'Amendment Simulator', icon: Clock },
  { id: 'history', label: 'Analysis History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // User profile preferences
  const [displayName, setDisplayName] = useState('Compliance Architect');
  const [organization, setOrganization] = useState('Global Compliance Engineering');
  const [defaultJurisdictions, setDefaultJurisdictions] = useState<Jurisdiction[]>([
    'India',
    'EU',
    'USA',
  ]);
  const [strictEvidenceMode, setStrictEvidenceMode] = useState(true);

  // Domain state
  const [uploadedDocs, setUploadedDocs] = useState<StatutoryProvision[]>([]);
  const [analyses, setAnalyses] = useState<ComplianceAnalysisRecord[]>(SAMPLE_DEMO_ANALYSES);
  const [activeAnalysis, setActiveAnalysis] = useState<ComplianceAnalysisRecord | null>(
    SAMPLE_DEMO_ANALYSES[0]
  );
  const [amendments, setAmendments] = useState<SimulatedAmendmentRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  const fullCorpus: StatutoryProvision[] = [...uploadedDocs, ...BUILT_IN_STATUTORY_CORPUS];

  useEffect(() => {
    testFirestoreConnection();
    fetch('/api/capabilities')
      .then((r) => r.json())
      .then((d) => setAiConfigured(Boolean(d.aiConfigured)))
      .catch(() => setAiConfigured(false));
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setUploadedDocs([]);
        setAnalyses(SAMPLE_DEMO_ANALYSES);
        setActiveAnalysis(SAMPLE_DEMO_ANALYSES[0]);
        setAmendments([]);
        setAuditLogs([]);
        return;
      }

      setLoadingWorkspace(true);
      try {
        const profile = await ensureUserProfile(firebaseUser);
        setDisplayName(profile.displayName);
        setOrganization(profile.organization || 'Global Compliance Engineering');
        if (profile.defaultJurisdictions && profile.defaultJurisdictions.length > 0) {
          setDefaultJurisdictions(profile.defaultJurisdictions);
        }
        setStrictEvidenceMode(profile.strictEvidenceMode);

        const [docs, userAnalyses, userAmendments, logs] = await Promise.all([
          fetchUserCorpusDocuments(firebaseUser.uid),
          fetchUserAnalyses(firebaseUser.uid),
          fetchUserAmendments(firebaseUser.uid),
          fetchAuditLogs(firebaseUser.uid),
        ]);

        setUploadedDocs(docs);
        const mergedAnalyses =
          userAnalyses.length > 0 ? userAnalyses : SAMPLE_DEMO_ANALYSES;
        setAnalyses(mergedAnalyses);
        setActiveAnalysis(mergedAnalyses[0] || null);
        setAmendments(userAmendments);
        setAuditLogs(logs);
      } catch (err: any) {
        setAuthError(err?.message || 'Unable to load persisted workspace.');
      } finally {
        setLoadingWorkspace(false);
      }
    });
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setAuthError(err?.message || 'Sign-in was cancelled or blocked.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const recordAudit = async (
    action: string,
    targetType: AuditLogRecord['targetType'],
    targetId: string,
    details: string
  ) => {
    if (user) {
      const saved = await appendAuditLog(user.uid, {
        action,
        targetType,
        targetId,
        details,
      });
      setAuditLogs((prev) => [saved, ...prev]);
    } else {
      setAuditLogs((prev) => [
        {
          id: `local-log-${Date.now()}`,
          userId: 'local-session',
          action,
          targetType,
          targetId,
          details,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
  };

  const handleAnalysisComplete = async (
    spec: ComplianceInputSpec,
    result: ComplianceAnalysisResult
  ) => {
    const conflictCount = result.conflicts.length;
    const resolvedCount = result.conflicts.filter((c) => c.evidenceStatus === 'verified').length;
    const status =
      result.rightsGuardian.overallStatus === 'blocked'
        ? 'blocked_rights_violation'
        : result.verificationMode === 'insufficient_evidence'
        ? 'review_required'
        : 'completed';

    let savedRecord: ComplianceAnalysisRecord;
    if (user) {
      savedRecord = await saveComplianceAnalysis(user.uid, {
        productFeature: spec.productFeature,
        industry: spec.industry,
        jurisdictions: spec.jurisdictions,
        verificationMode: result.verificationMode,
        status,
        riskLevel: result.riskLevel,
        conflictCount,
        resolvedCount,
        inputSpec: spec,
        resultPayload: result,
      });
    } else {
      const nowIso = new Date().toISOString();
      savedRecord = {
        id: `local-${Date.now()}`,
        userId: 'local-session',
        productFeature: spec.productFeature,
        industry: spec.industry,
        jurisdictions: spec.jurisdictions,
        verificationMode: result.verificationMode,
        status,
        riskLevel: result.riskLevel,
        conflictCount,
        resolvedCount,
        inputSpec: spec,
        resultPayload: result,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    setAnalyses((prev) => [savedRecord, ...prev.filter((a) => !a.id.startsWith('demo-'))]);
    setActiveAnalysis(savedRecord);
    await recordAudit(
      `Executed Analysis (${result.verificationMode})`,
      'analysis',
      savedRecord.id,
      `${spec.productFeature} across ${spec.jurisdictions.join(', ')} (${conflictCount} findings)`
    );
  };

  const handleAddCorpusDoc = async (
    docInput: Omit<StatutoryProvision, 'id' | 'sourceType' | 'keywords' | 'createdAt'>
  ) => {
    let created: StatutoryProvision;
    if (user) {
      created = await saveCorpusDocument(user.uid, docInput);
    } else {
      created = {
        ...docInput,
        id: `local-doc-${Date.now()}`,
        sourceType: 'uploaded_document',
        keywords: [docInput.jurisdiction.toLowerCase(), 'uploaded'],
        createdAt: new Date().toISOString(),
      };
    }
    setUploadedDocs((prev) => [created, ...prev]);
    await recordAudit(
      'Indexed Corpus Document',
      'corpus_document',
      created.id,
      `${created.jurisdiction}: ${created.legislationTitle} (${created.section})`
    );
  };

  const handleDeleteCorpusDoc = async (docId: string) => {
    if (user && !docId.startsWith('local-')) {
      await deleteCorpusDocument(docId);
    }
    setUploadedDocs((prev) => prev.filter((d) => d.id !== docId));
  };

  const handleSaveAmendment = async (
    amendment: Omit<SimulatedAmendmentRecord, 'id' | 'userId' | 'createdAt'>
  ): Promise<SimulatedAmendmentRecord> => {
    let saved: SimulatedAmendmentRecord;
    if (user && !amendment.analysisId.startsWith('demo-') && !amendment.analysisId.startsWith('local-')) {
      saved = await saveSimulatedAmendment(user.uid, amendment);
    } else {
      saved = {
        ...amendment,
        id: `local-amd-${Date.now()}`,
        userId: user?.uid || 'local-session',
        createdAt: new Date().toISOString(),
      };
    }
    setAmendments((prev) => [saved, ...prev]);
    await recordAudit(
      'Simulated Hypothetical Amendment',
      'amendment',
      saved.id,
      `${saved.jurisdiction}: ${saved.title}`
    );
    return saved;
  };

  const handleDeleteAnalysis = async (analysisId: string) => {
    if (user && !analysisId.startsWith('local-') && !analysisId.startsWith('demo-')) {
      await deleteComplianceAnalysis(analysisId);
    }
    setAnalyses((prev) => {
      const next = prev.filter((a) => a.id !== analysisId);
      if (activeAnalysis?.id === analysisId) {
        setActiveAnalysis(next[0] || null);
      }
      return next;
    });
  };

  const handleSavePreferences = async (prefs: {
    displayName: string;
    organization: string;
    defaultJurisdictions: Jurisdiction[];
    strictEvidenceMode: boolean;
  }) => {
    setDisplayName(prefs.displayName);
    setOrganization(prefs.organization);
    setDefaultJurisdictions(prefs.defaultJurisdictions);
    setStrictEvidenceMode(prefs.strictEvidenceMode);
    if (user) {
      await updateUserProfileSettings(user.uid, prefs);
    }
  };

  const activeNavMeta = NAV_ITEMS.find((i) => i.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-[#0A101E] border-r border-slate-800/90 flex flex-col justify-between transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 space-y-5 overflow-y-auto">
          {/* Brand Lockup */}
          <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2.5">
              <LexForgeLogo size={34} />
              <div>
                <div className="text-base font-bold tracking-tight text-white font-display leading-none">
                  LEXFORGE
                </div>
                <div className="text-[11px] text-slate-400 mt-1 leading-tight">
                  One Global Product. Multiple Laws. Zero Blind Spots.
                </div>
              </div>
            </div>
            <button
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="space-y-1" aria-label="Main Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium rounded-md transition-colors text-left ${
                    isActive
                      ? 'bg-blue-600/15 text-blue-300 border border-blue-500/30'
                      : 'text-slate-300 hover:bg-[#10192D] hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Workspace Identity Card */}
        <div className="p-4 border-t border-slate-800/80 space-y-2.5">
          {user ? (
            <div className="text-xs">
              <div className="font-medium text-slate-100 truncate">{displayName}</div>
              <div className="text-slate-400 truncate mt-0.5">{user.email}</div>
            </div>
          ) : (
            <button
              onClick={handleSignIn}
              className="w-full py-2 px-3 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors flex items-center justify-center gap-2"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In to Save Workspace
            </button>
          )}
          <div className="text-[11px] text-slate-500 flex items-center justify-between">
            <span>{aiConfigured ? 'Gemini AI Ready' : 'Demo Simulation'}</span>
            <span className="font-mono tabular-nums">{fullCorpus.length} Statutes</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb + Single Primary Action */}
        <header className="sticky top-0 z-20 h-14 bg-[#070B14]/95 backdrop-blur border-b border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 text-slate-300 hover:text-white border border-slate-800 rounded-md"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="text-slate-200 font-medium whitespace-nowrap">LexForge</span>
              <span aria-hidden="true">/</span>
              <span className="text-blue-400 font-medium whitespace-nowrap truncate">
                {activeNavMeta.label}
              </span>
              {activeAnalysis && (
                <>
                  <span className="hidden md:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="hidden md:inline text-slate-400 truncate max-w-xs">
                    {activeAnalysis.productFeature}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {loadingWorkspace && (
              <span className="text-xs text-slate-400 inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-blue-400" />
                Syncing...
              </span>
            )}
            <button
              onClick={() => setActiveTab('new-analysis')}
              className="px-3.5 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              New Analysis
            </button>
          </div>
        </header>

        {authError && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-2.5 bg-red-950/40 border border-red-700/50 rounded-md text-xs text-red-200 flex items-center justify-between">
            <span>{authError}</span>
            <button onClick={() => setAuthError(null)} className="text-red-300 hover:text-white ml-4">
              Dismiss
            </button>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {!authReady ? (
            <div className="space-y-4">
              <div className="h-10 w-64 bg-[#0D1424] rounded animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((k) => (
                  <div key={k} className="h-28 bg-[#0D1424] border border-slate-800 rounded-lg" />
                ))}
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeTab === 'overview' && (
                  <OverviewDashboard
                    analyses={analyses}
                    corpus={fullCorpus}
                    timeline={REGULATORY_TIMELINE}
                    onSelectAnalysis={(item, targetTab) => {
                      setActiveAnalysis(item);
                      setActiveTab((targetTab as NavTab) || 'conflicts');
                    }}
                    onNavigate={(tab) => setActiveTab(tab as NavTab)}
                  />
                )}

                {activeTab === 'new-analysis' && (
                  <ComplianceAnalysisView
                    aiConfigured={aiConfigured}
                    defaultJurisdictions={defaultJurisdictions}
                    uploadedDocs={uploadedDocs}
                    onAnalysisComplete={handleAnalysisComplete}
                    onOpenTab={(tab) => setActiveTab(tab as NavTab)}
                  />
                )}

                {activeTab === 'library' && (
                  <RegulatoryLibraryView
                    corpus={fullCorpus}
                    isAuthenticated={Boolean(user)}
                    onAddCorpusDoc={handleAddCorpusDoc}
                    onDeleteCorpusDoc={handleDeleteCorpusDoc}
                  />
                )}

                {activeTab === 'conflicts' && (
                  <ConflictMatrixView
                    analysis={activeAnalysis}
                    uploadedDocs={uploadedDocs}
                    onRightsCheckAudit={async (proposal, blocked) => {
                      await recordAudit(
                        blocked ? 'Rights Guardian Blocked Proposal' : 'Rights Guardian Verified Proposal',
                        'rights_guardian',
                        activeAnalysis?.id || 'workspace',
                        proposal.slice(0, 200)
                      );
                    }}
                    onNavigate={(tab) => setActiveTab(tab as NavTab)}
                  />
                )}

                {activeTab === 'architecture' && (
                  <ArchitectureDesignerView
                    analysis={activeAnalysis}
                    onNavigate={(tab) => setActiveTab(tab as NavTab)}
                  />
                )}

                {activeTab === 'policy' && (
                  <PolicyGeneratorView
                    analysis={activeAnalysis}
                    onExportAudit={async (analysisId, format) => {
                      await recordAudit(
                        `Exported Compliance Specification (${format})`,
                        'policy_export',
                        analysisId,
                        `Generated ${format} report with statutory citations and disclaimer.`
                      );
                    }}
                    onNavigate={(tab) => setActiveTab(tab as NavTab)}
                  />
                )}

                {activeTab === 'simulator' && (
                  <AmendmentSimulatorView
                    analyses={analyses}
                    activeAnalysis={activeAnalysis}
                    amendments={amendments}
                    uploadedDocs={uploadedDocs}
                    onSaveAmendment={handleSaveAmendment}
                  />
                )}

                {activeTab === 'history' && (
                  <AnalysisHistoryView
                    analyses={analyses}
                    auditLogs={auditLogs}
                    onSelectAnalysis={(item, tab) => {
                      setActiveAnalysis(item);
                      setActiveTab(tab as NavTab);
                    }}
                    onDeleteAnalysis={handleDeleteAnalysis}
                    onExportAudit={async (analysisId, format) => {
                      await recordAudit(
                        `Exported Compliance Specification (${format})`,
                        'policy_export',
                        analysisId,
                        `Generated ${format} report from Analysis History.`
                      );
                    }}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsView
                    user={user}
                    aiConfigured={aiConfigured}
                    displayName={displayName}
                    organization={organization}
                    defaultJurisdictions={defaultJurisdictions}
                    strictEvidenceMode={strictEvidenceMode}
                    onSavePreferences={handleSavePreferences}
                    onSignIn={handleSignIn}
                    onSignOut={handleSignOut}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>
    </div>
  );
}
