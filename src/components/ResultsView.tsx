import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  GitBranch,
  Info,
  Printer,
  RotateCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { downloadReportJson, formatRelativeTimestamp } from '../lib/storage.ts';
import { VECTOR_DEFINITIONS } from '../lib/vectors.ts';
import type { CheckType, ScanReport, SignalSeverity } from '../types/trackx.ts';
import { VerdictBadge } from './VerdictBadge.tsx';

interface ResultsViewProps {
  report: ScanReport | null;
  isScanning: boolean;
  onRerun: (type: CheckType, target: string) => Promise<void>;
  onNewSearch: () => void;
}

const SIGNAL_ICON: Record<SignalSeverity, typeof ShieldCheck> = {
  safe: ShieldCheck,
  info: Info,
  warning: AlertTriangle,
  danger: ShieldAlert,
};

const SIGNAL_COLOR: Record<SignalSeverity, string> = {
  safe: 'text-emerald-400',
  info: 'text-neutral-400',
  warning: 'text-amber-400',
  danger: 'text-red-400',
};

function scoreBarColor(verdict: ScanReport['verdict']): string {
  switch (verdict) {
    case 'Safe':
      return 'bg-emerald-500';
    case 'Suspicious':
      return 'bg-amber-500';
    case 'Malicious':
      return 'bg-red-500';
    case 'Unknown':
      return 'bg-neutral-600';
  }
}

export function ResultsView({ report, isScanning, onRerun, onNewSearch }: ResultsViewProps) {
  const [copied, setCopied] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);

  if (!report) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-neutral-800/90 bg-[#111113] px-6 py-14 text-center">
        <h1 className="text-xl font-semibold text-white">No Report Selected</h1>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-neutral-400">
          Run a new check in Search or select a previous verification from History.
        </p>
        <button
          type="button"
          onClick={onNewSearch}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition-colors hover:bg-neutral-200"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Go to Search</span>
        </button>
      </div>
    );
  }

  const vectorDef = VECTOR_DEFINITIONS[report.type];
  const vectorLabel = vectorDef.label;
  const pdfFileName = `${vectorDef.reportFilePrefix}REPORT`;
  const metadataEntries = Object.entries(report.metadata);
  const connections = report.connections ?? [];
  const datasetsChecked = (report.datasetsChecked ?? []).filter((d) => d.inCoverage);

  const handleCopySummary = async () => {
    const lines = [
      `TrackX Report — ${report.verdict}${typeof report.score === 'number' ? ` (${report.score}/100)` : ''}`,
      `Vector: ${vectorLabel}`,
      `Target: ${report.target}`,
      typeof report.scamProbability === 'number'
        ? `Scam Probability: ${report.scamProbability.toFixed(1)}%`
        : null,
      `Summary: ${report.summary}`,
      `Checked: ${report.checkedAt}`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted frames
    }
  };

  const handlePrintPdf = () => {
    const previousTitle = document.title;
    document.title = pdfFileName;

    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };

    window.addEventListener('afterprint', restoreTitle);
    window.print();
    window.setTimeout(restoreTitle, 1500);
  };

  const formattedFullDate = (() => {
    const d = new Date(report.checkedAt);
    return Number.isNaN(d.getTime()) ? report.checkedAt : d.toUTCString();
  })();

  return (
    <>
      {/* Interactive Screen Report */}
      <div className="print:hidden mx-auto max-w-5xl space-y-6">
        <section className="rounded-3xl border border-neutral-800/90 bg-[#111113] p-6 sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <VerdictBadge verdict={report.verdict} score={report.score} size="lg" />
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                  <span>{vectorLabel}</span>
                  {typeof report.scamProbability === 'number' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-neutral-300">
                        {report.scamProbability.toFixed(1)}% scam probability
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {typeof report.confidenceScore === 'number'
                      ? `${report.confidenceScore}% confidence`
                      : `${report.confidence} confidence`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{report.durationMs} ms</span>
                </div>
              </div>

              <h1 className="break-all text-lg font-semibold text-white sm:text-xl">
                {report.target}
              </h1>

              <p className="max-w-3xl text-xs leading-relaxed text-neutral-300 sm:text-sm">
                {report.summary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isScanning}
                onClick={() => onRerun(report.type, report.target)}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-[#050505] px-3.5 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-neutral-600 hover:text-white disabled:opacity-60 whitespace-nowrap"
              >
                <RotateCw className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                <span>Re-run</span>
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-[#050505] px-3.5 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-neutral-600 hover:text-white whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => downloadReportJson(report)}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-[#050505] px-3.5 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-neutral-600 hover:text-white whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                title={`Save as ${pdfFileName}.pdf`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-black transition-colors hover:bg-neutral-200 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Save PDF</span>
              </button>
            </div>
          </div>

          <div className="mt-6 border-t border-neutral-800/80 pt-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-neutral-400">Risk Score</span>
              <span className="text-neutral-200 tabular-nums">
                {typeof report.score === 'number' ? `${report.score} / 100` : 'Unrated'}
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-neutral-800">
              <div
                className={`h-full rounded-full transition-all duration-200 ${scoreBarColor(report.verdict)}`}
                style={{
                  width: `${typeof report.score === 'number' ? Math.max(4, report.score) : 12}%`,
                }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-neutral-500">
              <span>0 · Safe</span>
              <span>30–69 · Suspicious</span>
              <span>70–100 · Malicious</span>
            </div>
          </div>
        </section>

        {connections.length > 0 && (
          <section className="rounded-3xl border border-neutral-800/90 bg-[#111113] p-6">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-neutral-300" aria-hidden="true" />
              <h2 className="text-base font-semibold text-white">Connections</h2>
            </div>

            <div className="mt-4 divide-y divide-neutral-800/70">
              {connections.map((conn) => (
                <div
                  key={conn.id}
                  className="flex flex-col gap-2 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                      <span className="font-medium text-neutral-300">{conn.type}</span>
                      <ArrowRight className="h-3 w-3 text-neutral-600" aria-hidden="true" />
                      <span>{conn.relation}</span>
                    </div>
                    <p className="break-all text-sm font-medium text-white">{conn.value}</p>
                    {conn.detail && <p className="text-xs text-neutral-400">{conn.detail}</p>}
                  </div>

                  {conn.verdict && (
                    <div className="shrink-0">
                      <VerdictBadge verdict={conn.verdict} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-3xl border border-neutral-800/90 bg-[#111113] p-6 lg:col-span-7">
            <h2 className="text-base font-semibold text-white">Reasons &amp; Signals</h2>

            <ul className="mt-4 divide-y divide-neutral-800/70">
              {report.signals.map((signal, index) => {
                const Icon = SIGNAL_ICON[signal.severity];
                const metaParts = [
                  signal.code,
                  signal.entityValue ? `Entity: ${signal.entityValue}` : null,
                  signal.dataset ? `Dataset: ${signal.dataset}` : null,
                  typeof signal.weight === 'number'
                    ? `Weight: ${signal.weight > 0 ? `+${signal.weight}` : signal.weight}`
                    : null,
                ].filter(Boolean);

                return (
                  <li
                    key={`${signal.label}-${index}`}
                    className="flex items-start gap-3 py-3.5 first:pt-1 last:pb-1"
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${SIGNAL_COLOR[signal.severity]}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium text-white">{signal.label}</p>
                      <p className="text-xs leading-relaxed text-neutral-300">{signal.detail}</p>
                      {metaParts.length > 0 && (
                        <p className="text-xs text-neutral-500">{metaParts.join(' · ')}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="rounded-3xl border border-neutral-800/90 bg-[#111113] p-6 lg:col-span-5">
            <h2 className="text-base font-semibold text-white">Technical Details</h2>
            <p className="mt-1 text-xs text-neutral-500">
              Checked {formatRelativeTimestamp(report.checkedAt)}
            </p>

            {metadataEntries.length === 0 ? (
              <p className="mt-4 text-xs text-neutral-500">No additional details returned.</p>
            ) : (
              <dl className="mt-4 divide-y divide-neutral-800/70">
                {metadataEntries.map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                    <dt className="text-neutral-400 capitalize">{key.replace(/[_-]+/g, ' ')}</dt>
                    <dd
                      className="max-w-[60%] truncate text-neutral-100 tabular-nums"
                      title={String(value)}
                    >
                      {typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {datasetsChecked.length > 0 && (
              <div className="mt-5 border-t border-neutral-800/80 pt-4">
                <p className="text-xs font-medium text-neutral-400">Datasets Covered</p>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-300">
                  {datasetsChecked.map((d) => d.dataset.replace(/_/g, ' ')).join(' · ')}
                </p>
              </div>
            )}
          </section>
        </div>

        <section className="rounded-3xl border border-neutral-800/90 bg-[#111113]">
          <button
            type="button"
            onClick={() => setShowRawJson((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-3xl px-6 py-4 text-left text-xs font-medium text-neutral-300 transition-colors hover:bg-neutral-900/60 hover:text-white"
          >
            <span>Raw JSON Response</span>
            {showRawJson ? (
              <ChevronUp className="h-4 w-4 text-neutral-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-neutral-400" />
            )}
          </button>
          {showRawJson && (
            <div className="border-t border-neutral-800/80 px-6 py-4">
              <pre className="max-h-96 overflow-auto rounded-2xl border border-neutral-800 bg-[#050505] p-4 text-xs leading-relaxed text-neutral-300">
                {JSON.stringify(report.rawResponse, null, 2)}
              </pre>
            </div>
          )}
        </section>
      </div>

      {/* Simple, Crisp Print / PDF Report */}
      <div className="hidden print:block bg-white text-black text-xs leading-relaxed space-y-5">
        <div className="border-b border-neutral-300 pb-4">
          <div className="flex items-baseline justify-between">
            <h1 className="text-lg font-bold tracking-tight">TrackX {vectorLabel} Report</h1>
            <span className="text-neutral-600">{pdfFileName}.pdf</span>
          </div>
          <p className="mt-1 text-neutral-600">Checked: {formattedFullDate}</p>
        </div>

        <div className="space-y-1.5 border-b border-neutral-200 pb-4">
          <p>
            <strong>Target:</strong> {report.target}
          </p>
          <p>
            <strong>Verdict:</strong> {report.verdict}
            {typeof report.score === 'number' ? ` · Risk Score: ${report.score}/100` : ''}
            {typeof report.scamProbability === 'number'
              ? ` · Scam Probability: ${report.scamProbability.toFixed(1)}%`
              : ''}
          </p>
          <p className="pt-1 text-neutral-800">{report.summary}</p>
        </div>

        {connections.length > 0 && (
          <div className="space-y-1.5 border-b border-neutral-200 pb-4">
            <h2 className="text-sm font-semibold">Connections</h2>
            <ul className="space-y-1">
              {connections.map((conn) => (
                <li key={conn.id}>
                  <strong>{conn.type}</strong> ({conn.relation}): {conn.value}
                  {conn.detail ? ` — ${conn.detail}` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-1.5 border-b border-neutral-200 pb-4">
          <h2 className="text-sm font-semibold">Reasons &amp; Signals</h2>
          <ul className="space-y-1">
            {report.signals.map((signal, idx) => (
              <li key={idx}>
                <strong>{signal.label}:</strong> {signal.detail}
              </li>
            ))}
          </ul>
        </div>

        {metadataEntries.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-sm font-semibold">Key Details</h2>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1">
              {metadataEntries.slice(0, 14).map(([k, v]) => (
                <p key={k}>
                  <span className="text-neutral-600 capitalize">{k.replace(/[_-]+/g, ' ')}:</span>{' '}
                  {typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v)}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
