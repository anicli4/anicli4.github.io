import { RotateCw, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRelativeTimestamp } from '../lib/storage.ts';
import { VECTOR_DEFINITIONS, VECTOR_ORDER } from '../lib/vectors.ts';
import type { CheckType, ScanReport, Verdict } from '../types/trackx.ts';
import { VerdictBadge } from './VerdictBadge.tsx';

interface HistoryViewProps {
  history: ScanReport[];
  onOpenReport: (report: ScanReport) => void;
  onRerun: (type: CheckType, target: string) => Promise<void>;
  onDeleteReport: (id: string) => void;
  onClearHistory: () => void;
  onNewSearch: () => void;
}

const VERDICT_FILTERS: Array<'All' | Verdict> = [
  'All',
  'Safe',
  'Suspicious',
  'Malicious',
  'Unknown',
];

export function HistoryView({
  history,
  onOpenReport,
  onRerun,
  onDeleteReport,
  onClearHistory,
  onNewSearch,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [vectorFilter, setVectorFilter] = useState<'all' | CheckType>('all');
  const [verdictFilter, setVerdictFilter] = useState<'All' | Verdict>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'risk'>('newest');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredReports = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = history.filter((item) => {
      if (vectorFilter !== 'all' && item.type !== vectorFilter) return false;
      if (verdictFilter !== 'All' && item.verdict !== verdictFilter) return false;
      if (q) {
        const matchesTarget = item.target.toLowerCase().includes(q);
        const matchesSummary = item.summary.toLowerCase().includes(q);
        const matchesType = item.type.toLowerCase().includes(q);
        if (!matchesTarget && !matchesSummary && !matchesType) return false;
      }
      return true;
    });

    if (sortBy === 'risk') {
      return [...list].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    }
    return list;
  }, [history, query, vectorFilter, verdictFilter, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">History</h1>
          <p className="mt-1.5 text-sm text-neutral-400">
            Filter previous checks by indicator type or verdict, inspect reports, or re-run.
          </p>
        </div>

        {history.length > 0 && (
          <div className="shrink-0">
            {confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="rounded-full bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-500 whitespace-nowrap"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-full border border-neutral-800 px-4 py-2 text-xs font-medium text-neutral-300 hover:bg-neutral-900 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-[#111113] px-4 py-2 text-xs font-medium text-neutral-300 transition-colors hover:border-red-500/40 hover:text-red-300 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-4 rounded-3xl border border-neutral-800/90 bg-[#111113] p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by target, summary, or type..."
              className="w-full rounded-full border border-neutral-800 bg-[#050505] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="history-sort" className="text-xs text-neutral-400 whitespace-nowrap">
              Sort by
            </label>
            <select
              id="history-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'risk')}
              className="rounded-full border border-neutral-800 bg-[#050505] px-4 py-2.5 text-xs font-medium text-neutral-200 focus:border-neutral-500 focus:outline-none"
            >
              <option value="newest">Most Recent</option>
              <option value="risk">Highest Risk Score</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-neutral-800/80 pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setVectorFilter('all')}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                vectorFilter === 'all'
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
              }`}
            >
              All Vectors
            </button>
            {VECTOR_ORDER.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setVectorFilter(type)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  vectorFilter === type
                    ? 'bg-white text-black'
                    : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
                }`}
              >
                {VECTOR_DEFINITIONS[type].shortLabel}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {VERDICT_FILTERS.map((verdict) => (
              <button
                key={verdict}
                type="button"
                onClick={() => setVerdictFilter(verdict)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  verdictFilter === verdict
                    ? 'bg-neutral-800 text-white border border-neutral-700'
                    : 'text-neutral-400 border border-transparent hover:bg-neutral-900 hover:text-white'
                }`}
              >
                {verdict}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Table or Empty State */}
      {history.length === 0 ? (
        <div className="rounded-3xl border border-neutral-800/90 bg-[#111113] px-6 py-14 text-center">
          <p className="text-base font-semibold text-white">Your check history is empty</p>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-neutral-400">
            Every verification you run is saved here for fast review and PDF export.
          </p>
          <button
            type="button"
            onClick={onNewSearch}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition-colors hover:bg-neutral-200"
          >
            Run First Check
          </button>
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="rounded-3xl border border-neutral-800/90 bg-[#111113] px-6 py-12 text-center">
          <p className="text-base font-semibold text-white">No matching reports</p>
          <p className="mt-1 text-xs text-neutral-400">
            Adjust your search text or clear the active filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setVectorFilter('all');
              setVerdictFilter('All');
            }}
            className="mt-4 rounded-full border border-neutral-800 px-4 py-2 text-xs font-medium text-neutral-200 hover:bg-neutral-900"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-neutral-800/90 bg-[#111113]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-800 text-xs font-medium text-neutral-400">
                <th className="px-5 py-3.5">Target</th>
                <th className="px-5 py-3.5">Vector</th>
                <th className="px-5 py-3.5">Verdict</th>
                <th className="px-5 py-3.5">Checked</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/70">
              {filteredReports.map((report) => (
                <tr
                  key={report.id}
                  onClick={() => onOpenReport(report)}
                  className="cursor-pointer transition-colors hover:bg-neutral-900/70"
                >
                  <td className="max-w-[300px] truncate px-5 py-3.5 text-xs text-neutral-100">
                    {report.target}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-neutral-400 whitespace-nowrap">
                    {VECTOR_DEFINITIONS[report.type].shortLabel}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <VerdictBadge verdict={report.verdict} score={report.score} />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-neutral-400 tabular-nums whitespace-nowrap">
                    {formatRelativeTimestamp(report.checkedAt)}
                  </td>
                  <td
                    className="px-5 py-3.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onRerun(report.type, report.target)}
                        title="Re-run check"
                        aria-label={`Re-run check for ${report.target}`}
                        className="rounded-full p-2 text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReport(report.id)}
                        title="Delete report"
                        aria-label={`Delete report for ${report.target}`}
                        className="rounded-full p-2 text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
