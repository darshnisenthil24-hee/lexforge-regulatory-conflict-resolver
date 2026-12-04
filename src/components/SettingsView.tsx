import { useState } from 'react';
import { CheckCircle2, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Jurisdiction } from '../types/lexforge.ts';
import { LEXFORGE_DISCLAIMER } from '../types/lexforge.ts';

interface SettingsViewProps {
  user: User | null;
  aiConfigured: boolean;
  displayName: string;
  organization: string;
  defaultJurisdictions: Jurisdiction[];
  strictEvidenceMode: boolean;
  onSavePreferences: (prefs: {
    displayName: string;
    organization: string;
    defaultJurisdictions: Jurisdiction[];
    strictEvidenceMode: boolean;
  }) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const ALL_JURISDICTIONS: Jurisdiction[] = ['India', 'EU', 'USA', 'UK', 'Singapore'];

export function SettingsView({
  user,
  aiConfigured,
  displayName: initialName,
  organization: initialOrg,
  defaultJurisdictions: initialJurs,
  strictEvidenceMode: initialStrict,
  onSavePreferences,
  onSignIn,
  onSignOut,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(initialName);
  const [organization, setOrganization] = useState(initialOrg);
  const [defaultJurisdictions, setDefaultJurisdictions] = useState<Jurisdiction[]>(initialJurs);
  const [strictEvidenceMode, setStrictEvidenceMode] = useState(initialStrict);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const toggleJur = (j: Jurisdiction) => {
    setDefaultJurisdictions((prev) =>
      prev.includes(j) ? prev.filter((item) => item !== j) : [...prev, j]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePreferences({
        displayName,
        organization,
        defaultJurisdictions: defaultJurisdictions.length > 0 ? defaultJurisdictions : ['India', 'EU'],
        strictEvidenceMode,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="pb-3 border-b border-slate-800/80">
        <h1 className="text-2xl font-semibold text-white tracking-tight">
          Workspace Settings &amp; Security Controls
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage authenticated workspace persistence, default regulatory jurisdictions, and evidence verification thresholds.
        </p>
      </div>

      {/* Authentication & Security Card */}
      <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Enterprise Authentication</h2>
          <p className="text-xs text-slate-400 mt-1">
            {user
              ? `Signed in as ${user.email} · Persistent Firestore records & owner-scoped security rules active.`
              : 'Operating in local session mode. Sign in with Google to persist analyses, corpus documents, amendments, and audit logs.'}
          </p>
        </div>
        {user ? (
          <button
            onClick={onSignOut}
            className="px-4 py-2 text-xs font-medium bg-[#070B14] border border-slate-700 hover:border-red-500/60 text-slate-200 rounded-md inline-flex items-center gap-2 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        ) : (
          <button
            onClick={onSignIn}
            className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md inline-flex items-center gap-2 shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In with Google
          </button>
        )}
      </div>

      {/* Preferences Form */}
      <form
        onSubmit={handleSave}
        className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-white">Compliance Engineering Preferences</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Organization</label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-2">
            Default Jurisdictions for New Analyses
          </label>
          <div className="flex flex-wrap gap-2">
            {ALL_JURISDICTIONS.map((j) => {
              const active = defaultJurisdictions.includes(j);
              return (
                <button
                  key={j}
                  type="button"
                  onClick={() => toggleJur(j)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                    active
                      ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                      : 'bg-[#070B14] border-slate-800 text-slate-400'
                  }`}
                >
                  {j}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
          <div>
            <div className="text-xs font-medium text-slate-200">
              Strict Verbatim Citation Verification
            </div>
            <div className="text-xs text-slate-400">
              Quarantine any AI finding that cannot be matched verbatim against the active statutory corpus.
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="Enable strict verbatim citation verification"
            checked={strictEvidenceMode}
            onChange={(e) => setStrictEvidenceMode(e.target.checked)}
            className="w-4 h-4 accent-blue-600"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          {savedNotice ? (
            <span className="text-xs text-emerald-400 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Preferences saved.
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Capability Summary */}
      <div className="bg-[#0D1424] border border-slate-800/90 rounded-lg p-5 space-y-3 text-xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          Engine &amp; Privacy Boundaries
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-300">
          <div className="bg-[#070B14] border border-slate-800 rounded p-3">
            <span className="text-slate-400 block">Server-Side AI Pipeline</span>
            <span className="font-medium text-slate-100 mt-0.5 block">
              {aiConfigured
                ? 'Configured via server environment (never exposed to browser)'
                : 'Demo Simulation fallback active (configure server GEMINI_API_KEY for live RAG)'}
            </span>
          </div>
          <div className="bg-[#070B14] border border-slate-800 rounded p-3">
            <span className="text-slate-400 block">Database Security Rules</span>
            <span className="font-medium text-slate-100 mt-0.5 block">
              Firestore owner-scoped access controls &amp; immutable audit trail enforced
            </span>
          </div>
        </div>
      </div>

      <div className="text-xs text-slate-400">{LEXFORGE_DISCLAIMER}</div>
    </div>
  );
}
