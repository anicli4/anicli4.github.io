import { useState } from 'react';
import { DashboardView } from './components/DashboardView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { ResultsView } from './components/ResultsView.tsx';
import { SearchView } from './components/SearchView.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { TopBar } from './components/TopBar.tsx';
import {
  clearScanHistory,
  deleteScanReport,
  loadScanHistory,
  prependScanReport,
} from './lib/storage.ts';
import type {
  AppView,
  CheckApiResponse,
  CheckType,
  ScanReport,
} from './types/trackx.ts';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [selectedVector, setSelectedVector] = useState<CheckType>('url');
  const [history, setHistory] = useState<ScanReport[]>(() => loadScanHistory());
  const [activeReport, setActiveReport] = useState<ScanReport | null>(() => {
    const initial = loadScanHistory();
    return initial[0] ?? null;
  });
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleStartCheck = (type?: CheckType) => {
    if (type) setSelectedVector(type);
    setScanError(null);
    setActiveView('search');
  };

  const handleRunCheck = async (type: CheckType, target: string, chain?: string) => {
    setIsScanning(true);
    setScanError(null);

    try {
      const response = await fetch(`/api/check/${type}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target, chain }),
      });

      const payload = (await response.json()) as CheckApiResponse;
      if (!response.ok || !payload.ok || !payload.report) {
        setScanError(payload.error ?? `Request failed with HTTP ${response.status}.`);
        return;
      }

      const updatedHistory = prependScanReport(payload.report);
      setHistory(updatedHistory);
      setActiveReport(payload.report);
      setActiveView('results');
    } catch {
      setScanError('Network error while contacting TrackX backend. Please try again.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleOpenReport = (report: ScanReport) => {
    setActiveReport(report);
    setActiveView('results');
  };

  const handleDeleteReport = (id: string) => {
    const updated = deleteScanReport(id);
    setHistory(updated);
    if (activeReport?.id === id) {
      setActiveReport(updated[0] ?? null);
    }
  };

  const handleClearHistory = () => {
    const cleared = clearScanHistory();
    setHistory(cleared);
    setActiveReport(null);
  };

  return (
    <div className="flex min-h-screen bg-[#050505] text-neutral-100 print:block print:bg-white print:text-black">
      <Sidebar
        activeView={activeView}
        onNavigate={setActiveView}
        historyCount={history.length}
        hasActiveReport={activeReport !== null}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeView={activeView}
          onNewCheck={() => handleStartCheck()}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-8 print:max-w-none print:p-0">
          {activeView === 'dashboard' && (
            <DashboardView
              history={history}
              onStartCheck={handleStartCheck}
              onOpenReport={handleOpenReport}
              onOpenHistory={() => setActiveView('history')}
            />
          )}

          {activeView === 'search' && (
            <SearchView
              selectedType={selectedVector}
              onSelectType={setSelectedVector}
              isScanning={isScanning}
              scanError={scanError}
              onSubmitCheck={handleRunCheck}
            />
          )}

          {activeView === 'results' && (
            <ResultsView
              report={activeReport}
              isScanning={isScanning}
              onRerun={handleRunCheck}
              onNewSearch={() => handleStartCheck()}
            />
          )}

          {activeView === 'history' && (
            <HistoryView
              history={history}
              onOpenReport={handleOpenReport}
              onRerun={handleRunCheck}
              onDeleteReport={handleDeleteReport}
              onClearHistory={handleClearHistory}
              onNewSearch={() => handleStartCheck()}
            />
          )}
        </main>
      </div>
    </div>
  );
}
