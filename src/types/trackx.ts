export type CheckType = 'url' | 'domain' | 'email' | 'phone' | 'ip' | 'crypto';

export type Verdict = 'Safe' | 'Suspicious' | 'Malicious' | 'Unknown';

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export type SignalSeverity = 'safe' | 'info' | 'warning' | 'danger';

export type AppView = 'dashboard' | 'search' | 'results' | 'history';

export interface ReportSignal {
  label: string;
  code?: string;
  severity: SignalSeverity;
  detail: string;
  weight?: number;
  dataset?: string;
  sourceClass?: string;
  entityValue?: string;
}

export interface ReportConnection {
  id: string;
  type: string;
  value: string;
  relation: string;
  verdict?: Verdict;
  detail?: string;
}

export interface DatasetCoverage {
  dataset: string;
  inCoverage: boolean;
}

export interface ScanReport {
  id: string;
  type: CheckType;
  target: string;
  rawInput: string;
  verdict: Verdict;
  score: number | null;
  scamProbability?: number | null;
  confidence: ConfidenceLevel;
  confidenceScore?: number | null;
  summary: string;
  reasonCodes?: string[];
  signals: ReportSignal[];
  connections?: ReportConnection[];
  datasetsChecked?: DatasetCoverage[];
  metadata: Record<string, string | number | boolean>;
  source: 'live' | 'mock';
  checkedAt: string;
  durationMs: number;
  rawResponse: unknown;
}

export interface ProviderStatus {
  type: CheckType;
  label: string;
  configured: boolean;
  endpointPattern: string;
  envTokenName: string;
}

export interface CheckRequestPayload {
  target: string;
  chain?: string;
  useMock?: boolean;
}

export interface CheckApiResponse {
  ok: boolean;
  report?: ScanReport;
  error?: string;
}
