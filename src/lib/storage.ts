import type { ScanReport } from '../types/trackx.ts';

const STORAGE_KEY = 'trackx.scan_history.v1';
const MAX_STORED_REPORTS = 200;

export function loadScanHistory(): ScanReport[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScanReport =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.type === 'string' &&
        typeof item.target === 'string' &&
        typeof item.verdict === 'string',
    );
  } catch {
    return [];
  }
}

export function saveScanHistory(reports: ScanReport[]): void {
  try {
    const bounded = reports.slice(0, MAX_STORED_REPORTS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Trim older reports if browser localStorage quota is full
    try {
      const compact = reports.slice(0, 40);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage failures silently
    }
  }
}

export function prependScanReport(report: ScanReport): ScanReport[] {
  const existing = loadScanHistory();
  const next = [report, ...existing.filter((item) => item.id !== report.id)].slice(
    0,
    MAX_STORED_REPORTS,
  );
  saveScanHistory(next);
  return next;
}

export function deleteScanReport(id: string): ScanReport[] {
  const next = loadScanHistory().filter((item) => item.id !== id);
  saveScanHistory(next);
  return next;
}

export function clearScanHistory(): ScanReport[] {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
  return [];
}

export function downloadReportJson(report: ScanReport): void {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const safeTarget = report.target.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 40);
  anchor.href = url;
  anchor.download = `trackx-${report.type}-${safeTarget}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function formatRelativeTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unknown time';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
