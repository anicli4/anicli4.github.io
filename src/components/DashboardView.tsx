import {
  ArrowRight,
  Coins,
  Globe,
  Link2,
  Mail,
  Network,
  Phone,
  Search,
} from 'lucide-react';
import { formatRelativeTimestamp } from '../lib/storage.ts';
import { VECTOR_DEFINITIONS, VECTOR_ORDER } from '../lib/vectors.ts';
import type { CheckType, ScanReport, Verdict } from '../types/trackx.ts';
import { VerdictBadge } from './VerdictBadge.tsx';

interface DashboardViewProps {
  history: ScanReport[];
  onStartCheck: (type?: CheckType) => void;
  onOpenReport: (report: ScanReport) => void;
  onOpenHistory: () => void;
}

const VECTOR_ICONS: Record<CheckType, typeof Link2> = {
  url: Link2,
  domain: Globe,
  email: Mail,
  phone: Phone,
  ip: Network,
  crypto: Coins,
};

export function DashboardView({
  history,
  onStartCheck,
  onOpenReport,
  onOpenHistory,
}: DashboardViewProps) {
  const counts: Record<Verdict, number> = {
    Safe: 0,
    Suspicious: 0,
    Malicious: 0,
    Unknown: 0,
  };

  for (const item of history) {
    counts[item.verdict] = (counts[item.verdict] ?? 0) + 1;
  }

  const recentReports = history.slice(0, 6);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Overview
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-neutral-400">
            Verify links, domains, email addresses, phone numbers, IP addresses, and crypto wallets.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onStartCheck('url')}
          className="inline-flex items-center gap-2 self-start rounded-full border border-neutral-800 bg-[#111113] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:border-neutral-700 hover:bg-neutral-900 whitespace-nowrap shrink-0"
        >
          <Search className="h-4 w-4 text-neutral-300" aria-hidden="true" />
          <span>Open Search</span>
        </button>
      </div>

      {/* KPI Strip */}
      <section aria-label="Verification summary">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-2xl border border-neutral-800/90 bg-[#111113] p-5">
            <p className="text-xs font-medium text-neutral-400">Total Checks</p>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {history.length}
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-800/90 bg-[#111113] p-5">
            <p className="text-xs font-medium text-emerald-400">Safe</p>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {counts.Safe}
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-800/90 bg-[#111113] p-5">
            <p className="text-xs font-medium text-amber-400">Suspicious</p>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {counts.Suspicious}
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-800/90 bg-[#111113] p-5">
            <p className="text-xs font-medium text-red-400">Malicious</p>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {counts.Malicious}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-neutral-800/90 bg-[#111113] p-5 sm:col-span-1">
            <p className="text-xs font-medium text-neutral-400">Unknown</p>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {counts.Unknown}
            </p>
          </div>
        </div>
      </section>

      {/* 6 Check Vectors Quick-Launch */}
      <section aria-label="Check vectors" className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Check Vectors</h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {VECTOR_ORDER.map((type) => {
            const def = VECTOR_DEFINITIONS[type];
            const Icon = VECTOR_ICONS[type];
            const vectorCount = history.filter((item) => item.type === type).length;

            return (
              <button
                key={type}
                type="button"
                onClick={() => onStartCheck(type)}
                className="group flex flex-col justify-between rounded-2xl border border-neutral-800/90 bg-[#111113] p-5 text-left transition-colors duration-150 hover:border-neutral-600 hover:bg-[#161619] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-white">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="text-base font-semibold text-white">{def.label}</span>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-neutral-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-neutral-400">
                    {def.description}
                  </p>
                </div>

                <div className="mt-4 border-t border-neutral-800/80 pt-3 text-xs text-neutral-500 tabular-nums">
                  {vectorCount} {vectorCount === 1 ? 'check' : 'checks'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Checks Table */}
      <section aria-label="Recent checks" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Recent Checks</h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-xs font-medium text-neutral-300 underline underline-offset-4 hover:text-white transition-colors whitespace-nowrap"
            >
              View all history
            </button>
          )}
        </div>

        {recentReports.length === 0 ? (
          <div className="rounded-3xl border border-neutral-800/90 bg-[#111113] px-6 py-12 text-center">
            <p className="text-base font-semibold text-white">No checks yet</p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-neutral-400">
              Run your first check on a link, domain, email, phone number, IP, or crypto wallet.
            </p>
            <button
              type="button"
              onClick={() => onStartCheck('url')}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition-colors hover:bg-neutral-200"
            >
              Run First Check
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
                  <th className="px-5 py-3.5 text-right">Checked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/70">
                {recentReports.map((report) => (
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
                    <td className="px-5 py-3.5 text-right text-xs text-neutral-400 tabular-nums whitespace-nowrap">
                      {formatRelativeTimestamp(report.checkedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
