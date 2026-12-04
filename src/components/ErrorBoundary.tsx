import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected workspace error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070B14] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#0D1424] border border-red-500/40 rounded-lg p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">LexForge Workspace Error</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              An error occurred while rendering or accessing persistent compliance records.
            </p>
            <pre className="text-xs font-mono bg-[#070B14] border border-slate-800 rounded p-3 text-red-300 overflow-x-auto whitespace-pre-wrap">
              {this.state.message}
            </pre>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors"
            >
              Recover Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
