import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import type { Jurisdiction, StatutoryProvision } from '../types/lexforge.ts';

interface RegulatoryLibraryViewProps {
  corpus: StatutoryProvision[];
  isAuthenticated: boolean;
  onAddCorpusDoc: (
    doc: Omit<StatutoryProvision, 'id' | 'sourceType' | 'keywords' | 'createdAt'>
  ) => Promise<void>;
  onDeleteCorpusDoc: (docId: string) => Promise<void>;
}

const JURISDICTIONS: Jurisdiction[] = ['India', 'EU', 'USA', 'UK', 'Singapore'];

export function RegulatoryLibraryView({
  corpus,
  isAuthenticated,
  onAddCorpusDoc,
  onDeleteCorpusDoc,
}: RegulatoryLibraryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [jurFilter, setJurFilter] = useState<'All' | Jurisdiction>('All');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'built_in_statute' | 'uploaded_document'>('all');
  const [selectedDoc, setSelectedDoc] = useState<StatutoryProvision | null>(corpus[0] || null);

  // Upload state
  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>('EU');
  const [legislationTitle, setLegislationTitle] = useState('');
  const [section, setSection] = useState('');
  const [subsection, setSubsection] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('2025-01-01');
  const [sourceFilename, setSourceFilename] = useState('custom_statute.txt');
  const [content, setContent] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const filteredCorpus = corpus.filter((doc) => {
    const matchesJur = jurFilter === 'All' || doc.jurisdiction === jurFilter;
    const matchesSrc = sourceFilter === 'all' || doc.sourceType === sourceFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      doc.title.toLowerCase().includes(q) ||
      doc.legislationTitle.toLowerCase().includes(q) ||
      doc.section.toLowerCase().includes(q) ||
      doc.content.toLowerCase().includes(q);
    return matchesJur && matchesSrc && matchesSearch;
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMessage(null);
    setSourceFilename(file.name);
    if (!title) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }

    setExtracting(true);
    try {
      const isPlainText =
        file.type.startsWith('text/') || /\.(txt|md|json|csv)$/i.test(file.name);

      if (isPlainText) {
        const text = await file.text();
        setContent(text.slice(0, 115000));
        setStatusMessage({
          type: 'success',
          text: `Loaded ${text.length.toLocaleString()} characters from ${file.name}. Review metadata and click Index Document.`,
        });
      } else {
        const arrayBuf = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuf);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64Data = btoa(binary);

        const res = await fetch('/api/corpus/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type || 'application/pdf',
            base64Data,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not extract PDF text.');
        }
        setContent(data.extractedText);
        setStatusMessage({
          type: 'success',
          text: `Extracted statutory text from ${file.name} (${data.method}). Verify fields before indexing.`,
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'File extraction failed. You may paste statutory text manually below.',
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    if (!title.trim() || !legislationTitle.trim() || !section.trim() || content.trim().length < 15) {
      setStatusMessage({
        type: 'error',
        text: 'Title, Legislation Title, Section, and at least 15 characters of statutory text are required.',
      });
      return;
    }

    setSaving(true);
    try {
      await onAddCorpusDoc({
        title: title.trim(),
        jurisdiction,
        legislationTitle: legislationTitle.trim(),
        section: section.trim(),
        subsection: subsection.trim() || section.trim(),
        effectiveDate: effectiveDate.trim() || '2025-01-01',
        sourceFilename: sourceFilename.trim() || 'uploaded_statute.txt',
        content: content.trim(),
      });
      setStatusMessage({
        type: 'success',
        text: isAuthenticated
          ? 'Statutory document indexed and persisted to Firestore corpus.'
          : 'Statutory document indexed to active session corpus (sign in to persist across sessions).',
      });
      setTitle('');
      setLegislationTitle('');
      setSection('');
      setSubsection('');
      setContent('');
      setShowUpload(false);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to save corpus document.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Regulatory Library &amp; Legal Evidence Engine
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Searchable statutory corpus used for verbatim RAG citation verification. Every legal claim must trace here.
          </p>
        </div>

        <button
          onClick={() => setShowUpload((v) => !v)}
          className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <FileUp className="w-4 h-4" />
          {showUpload ? 'Close Upload Form' : 'Upload PDF / Legal Text'}
        </button>
      </div>

      {statusMessage && (
        <div
          className={`px-4 py-3 rounded-md border text-xs ${
            statusMessage.type === 'error'
              ? 'bg-red-950/40 border-red-700/50 text-red-200'
              : 'bg-emerald-950/35 border-emerald-700/50 text-emerald-200'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Upload Drawer */}
      {showUpload && (
        <form
          onSubmit={handleSaveDocument}
          className="bg-[#0D1424] border border-blue-500/40 rounded-lg p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Index Statutory Document</h2>
              <p className="text-xs text-slate-400">
                Upload a PDF or plain-text statute (.pdf, .txt, .md) or paste official regulatory clauses.
              </p>
            </div>
            <label className="px-3.5 py-2 text-xs font-medium bg-[#070B14] border border-slate-700 hover:border-blue-500 text-slate-200 rounded-md cursor-pointer inline-flex items-center gap-2 shrink-0">
              {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5" />}
              {extracting ? 'Extracting Text...' : 'Choose PDF / Text File'}
              <input
                type="file"
                accept=".pdf,.txt,.md,.json,.csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Jurisdiction</label>
              <select
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value as Jurisdiction)}
                className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100"
              >
                {JURISDICTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Document Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. India DPDP Rules — Breach Clause"
                required
                className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Legislation Title</label>
              <input
                type="text"
                value={legislationTitle}
                onChange={(e) => setLegislationTitle(e.target.value)}
                placeholder="e.g. Digital Personal Data Protection Act, 2023"
                required
                className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Section / Article</label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. Section 8"
                required
                className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Subsection</label>
              <input
                type="text"
                value={subsection}
                onChange={(e) => setSubsection(e.target.value)}
                placeholder="e.g. 8(6)"
                className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Effective Date</label>
              <input
                type="text"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Verbatim Statutory Text (Indexed for RAG Citation Verification)
            </label>
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste exact statutory text extracted from official legislation..."
              required
              className="w-full bg-[#070B14] border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-100 font-mono"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md disabled:opacity-60"
            >
              {saving ? 'Indexing...' : 'Index Into Evidence Corpus'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#0D1424] border border-slate-800/90 rounded-lg p-3.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search statutes, sections, quotations, or keywords..."
            className="w-full bg-[#070B14] border border-slate-800 rounded-md pl-9 pr-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#070B14] border border-slate-800 rounded-md">
            {(['All', ...JURISDICTIONS] as const).map((j) => (
              <button
                key={j}
                onClick={() => setJurFilter(j)}
                className={`px-2.5 py-1 text-xs rounded font-medium transition-colors ${
                  jurFilter === j ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {j}
              </button>
            ))}
          </div>
          <select
            aria-label="Filter by document source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as any)}
            className="bg-[#070B14] border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All Sources ({corpus.length})</option>
            <option value="built_in_statute">Built-in Statutes</option>
            <option value="uploaded_document">Uploaded Documents</option>
          </select>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-[#0D1424] border border-slate-800/90 rounded-lg divide-y divide-slate-800/80 max-h-[620px] overflow-y-auto">
          {filteredCorpus.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No statutory documents match your search filters.
            </div>
          ) : (
            filteredCorpus.map((doc) => {
              const active = selectedDoc?.id === doc.id;
              return (
                <button
                  key={doc.id}
                  onClick={() => setSelectedDoc(doc)}
                  className={`w-full text-left p-4 transition-colors ${
                    active ? 'bg-[#121E36]' : 'hover:bg-[#10192D]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-medium text-blue-400">
                      {doc.jurisdiction} · {doc.section}
                    </span>
                    <span className="font-mono">
                      {doc.sourceType === 'uploaded_document' ? 'Uploaded' : 'Statute'}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-100">{doc.title}</div>
                  <div className="mt-1 text-xs text-slate-400 truncate">{doc.legislationTitle}</div>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 bg-[#0D1424] border border-slate-800/90 rounded-lg p-5">
          {selectedDoc ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-800/80">
                <div>
                  <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified Corpus Provision · {selectedDoc.jurisdiction}
                  </div>
                  <h2 className="text-lg font-semibold text-white mt-1">{selectedDoc.title}</h2>
                  <p className="text-xs text-slate-300 mt-0.5">{selectedDoc.legislationTitle}</p>
                </div>
                {selectedDoc.sourceType === 'uploaded_document' && (
                  <button
                    onClick={() => {
                      onDeleteCorpusDoc(selectedDoc.id);
                      setSelectedDoc(corpus[0] || null);
                    }}
                    className="p-2 text-slate-400 hover:text-red-400 border border-slate-800 rounded-md"
                    title="Delete uploaded document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-[#070B14] border border-slate-800/80 rounded p-2.5">
                  <span className="text-slate-400 block">Section</span>
                  <span className="text-slate-100 font-mono mt-0.5 block">{selectedDoc.section}</span>
                </div>
                <div className="bg-[#070B14] border border-slate-800/80 rounded p-2.5">
                  <span className="text-slate-400 block">Subsection</span>
                  <span className="text-slate-100 font-mono mt-0.5 block">
                    {selectedDoc.subsection || selectedDoc.section}
                  </span>
                </div>
                <div className="bg-[#070B14] border border-slate-800/80 rounded p-2.5">
                  <span className="text-slate-400 block">Effective Date</span>
                  <span className="text-slate-100 font-mono mt-0.5 block">
                    {selectedDoc.effectiveDate}
                  </span>
                </div>
                <div className="bg-[#070B14] border border-slate-800/80 rounded p-2.5">
                  <span className="text-slate-400 block">Source Document</span>
                  <span className="text-slate-100 font-mono mt-0.5 block truncate">
                    {selectedDoc.sourceFilename}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-2">
                  <BookOpen className="w-3.5 h-3.5 text-blue-400" />
                  Verbatim Statutory Text
                </div>
                <div className="bg-[#070B14] border border-slate-800 rounded-md p-4 text-sm text-slate-200 leading-relaxed font-mono whitespace-pre-wrap">
                  {selectedDoc.content}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                <span className="font-mono">Corpus ID: {selectedDoc.id}</span>
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <FileText className="w-3.5 h-3.5 text-violet-400" />
                  Exact substring matching enforced on all AI citations
                </span>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-slate-400">
              Select a statutory document to inspect its verbatim clauses and evidence metadata.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
