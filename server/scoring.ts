import crypto from 'node:crypto';
import type {
  CheckType,
  ConfidenceLevel,
  DatasetCoverage,
  ReportConnection,
  ReportSignal,
  ScanReport,
  SignalSeverity,
  Verdict,
} from '../src/types/trackx.ts';

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickString(obj: JsonRecord, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

function pickNumber(obj: JsonRecord, keys: string[]): number | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val))) {
      return Number(val);
    }
  }
  return undefined;
}

function pickBoolean(obj: JsonRecord, keys: string[]): boolean | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'boolean') return val;
  }
  return undefined;
}

function mapVerdictString(verdictString: string | undefined): Verdict | null {
  if (!verdictString) return null;
  const normalized = verdictString.toLowerCase();
  if (
    ['safe', 'clean', 'benign', 'legitimate', 'trusted', 'low', 'pass', 'verified', 'allow'].includes(
      normalized,
    )
  ) {
    return 'Safe';
  }
  if (
    [
      'suspicious',
      'warning',
      'caution',
      'medium',
      'moderate',
      'review',
      'questionable',
      'flagged',
      'elevated',
    ].includes(normalized)
  ) {
    return 'Suspicious';
  }
  if (
    [
      'malicious',
      'scam',
      'phishing',
      'fraud',
      'high',
      'critical',
      'dangerous',
      'blocked',
      'bad',
      'unsafe',
      'blacklisted',
    ].includes(normalized)
  ) {
    return 'Malicious';
  }
  if (['unknown', 'unrated', 'none', 'pending', 'not_found', 'no_data', 'indeterminate'].includes(normalized)) {
    return 'Unknown';
  }
  return null;
}

/**
 * Maps any upstream verdict/status string or numeric risk score into TrackX's
 * canonical 4-state verdict: Safe | Suspicious | Malicious | Unknown.
 */
export function resolveVerdict(raw: JsonRecord): { verdict: Verdict; score: number | null } {
  const verdictString = pickString(raw, [
    'verdict',
    'status',
    'risk_level',
    'riskLevel',
    'classification',
    'result',
    'safety',
    'threat_level',
    'threatLevel',
    'label',
  ]);

  let score = pickNumber(raw, [
    'risk_score',
    'riskScore',
    'score',
    'threat_score',
    'threatScore',
    'fraud_score',
    'fraudScore',
  ]);

  if (typeof score === 'number') {
    score = Math.max(0, Math.min(100, Math.round(score)));
  }

  const mapped = mapVerdictString(verdictString);
  if (mapped === 'Safe') return { verdict: 'Safe', score: score ?? 0 };
  if (mapped === 'Suspicious') return { verdict: 'Suspicious', score: score ?? 54 };
  if (mapped === 'Malicious') return { verdict: 'Malicious', score: score ?? 91 };
  if (mapped === 'Unknown') return { verdict: 'Unknown', score: score ?? null };

  const isMaliciousFlag = pickBoolean(raw, ['malicious', 'is_scam', 'isScam', 'scam', 'phishing', 'blocked']);
  const isSuspiciousFlag = pickBoolean(raw, ['suspicious', 'is_suspicious', 'isSuspicious', 'flagged']);
  const isSafeFlag = pickBoolean(raw, ['safe', 'is_safe', 'isSafe', 'clean']);

  if (isMaliciousFlag === true) return { verdict: 'Malicious', score: score ?? 90 };
  if (isSuspiciousFlag === true) return { verdict: 'Suspicious', score: score ?? 55 };
  if (isSafeFlag === true) return { verdict: 'Safe', score: score ?? 0 };

  if (typeof score === 'number') {
    if (score >= 70) return { verdict: 'Malicious', score };
    if (score >= 30) return { verdict: 'Suspicious', score };
    return { verdict: 'Safe', score };
  }

  return { verdict: 'Unknown', score: null };
}

function resolveConfidence(
  raw: JsonRecord,
  verdict: Verdict,
): { confidence: ConfidenceLevel; confidenceScore: number | null } {
  const numericConf = pickNumber(raw, ['confidence', 'confidence_score', 'confidenceScore']);
  if (typeof numericConf === 'number') {
    const normalizedPct = numericConf <= 1 ? Math.round(numericConf * 100) : Math.round(numericConf);
    const level: ConfidenceLevel =
      normalizedPct >= 75 ? 'High' : normalizedPct >= 45 ? 'Medium' : 'Low';
    return { confidence: level, confidenceScore: Math.max(0, Math.min(100, normalizedPct)) };
  }

  const conf = pickString(raw, ['confidence', 'confidence_level', 'confidenceLevel'])?.toLowerCase();
  if (conf === 'high') return { confidence: 'High', confidenceScore: 90 };
  if (conf === 'medium') return { confidence: 'Medium', confidenceScore: 60 };
  if (conf === 'low') return { confidence: 'Low', confidenceScore: 30 };

  if (verdict === 'Unknown') return { confidence: 'Low', confidenceScore: null };
  if (verdict === 'Malicious' || verdict === 'Safe') return { confidence: 'High', confidenceScore: null };
  return { confidence: 'Medium', confidenceScore: null };
}

function severityForVerdict(verdict: Verdict): SignalSeverity {
  if (verdict === 'Safe') return 'safe';
  if (verdict === 'Suspicious') return 'warning';
  if (verdict === 'Malicious') return 'danger';
  return 'info';
}

const KNOWN_REASON_DESCRIPTIONS: Record<string, { title: string; describe: (ev: JsonRecord) => string }> = {
  DOMAIN_BRAND_ON_ABUSED_TLD: {
    title: 'Brand Impersonation on High-Abuse TLD',
    describe: (ev) => {
      const brand = typeof ev.brand_id === 'string' ? `"${ev.brand_id}"` : 'a known brand';
      const tld = typeof ev.tld === 'string' ? `.${ev.tld}` : 'a high-abuse TLD';
      return `Combines ${brand} with ${tld}, a top-level domain frequently abused in phishing campaigns.`;
    },
  },
  DOMAIN_LOOKALIKE_BRAND_WORD: {
    title: 'Lookalike Brand Keyword Detected',
    describe: (ev) => {
      const brand = typeof ev.brand_id === 'string' ? `"${ev.brand_id}"` : 'a protected brand';
      return `Domain embeds ${brand} alongside security/login terms to mimic an official service.`;
    },
  },
  DOMAIN_ALLOWLISTED: {
    title: 'Verified First-Party Allowlisted Domain',
    describe: () =>
      'Domain is verified on the BeWary allowlist as an authentic, high-reputation property.',
  },
  URL_SHORTENER_REDIRECT: {
    title: 'Shortened Link / Multi-Hop Redirect',
    describe: () => 'URL uses a link shortener or redirects through intermediate hops before landing.',
  },
  DOMAIN_NEWLY_REGISTERED: {
    title: 'Recently Registered Domain',
    describe: () => 'Domain registration is recent, a common characteristic of short-lived scam infrastructure.',
  },
};

function humanizeCode(code: string): string {
  return code
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function formatEvidenceText(evidence: JsonRecord): string {
  const entries = Object.entries(evidence).filter(
    ([, v]) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean',
  );
  if (entries.length === 0) return '';
  return entries
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`)
    .join(' · ');
}

/**
 * Extracts informative signals for both BeWary's structured signal objects
 * ({ code, entity, severity, weight, source_class, dataset, evidence }) and generic shapes.
 */
function extractSignals(
  raw: JsonRecord,
  verdict: Verdict,
  entityLookup: Map<string, JsonRecord>,
): ReportSignal[] {
  const signals: ReportSignal[] = [];

  const structuredList = raw.signals ?? raw.findings ?? raw.indicators ?? raw.checks;
  if (Array.isArray(structuredList)) {
    for (const item of structuredList) {
      if (isRecord(item)) {
        const code = pickString(item, ['code', 'reason_code']);
        const weight = pickNumber(item, ['weight']);
        const dataset = pickString(item, ['dataset']);
        const sourceClass = pickString(item, ['source_class', 'sourceClass']);
        const entityId = pickString(item, ['entity']);
        const entityRecord = entityId ? entityLookup.get(entityId) : undefined;
        const entityValue = entityRecord
          ? pickString(entityRecord, ['normalized', 'value'])
          : undefined;
        const evidence = isRecord(item.evidence) ? item.evidence : {};

        const known = code ? KNOWN_REASON_DESCRIPTIONS[code] : undefined;
        const label =
          known?.title ??
          pickString(item, ['label', 'title', 'name', 'category']) ??
          (code ? humanizeCode(code) : 'Signal');

        let detail =
          pickString(item, ['detail', 'description', 'message', 'reason']) ??
          (known ? known.describe(evidence) : '');

        if (!detail) {
          const evText = formatEvidenceText(evidence);
          detail = evText
            ? `Triggered by ${evText}.`
            : `Flagged by ${dataset ?? 'intelligence'} feed${sourceClass ? ` (${sourceClass})` : ''}.`;
        } else {
          const evText = formatEvidenceText(evidence);
          if (evText && !known) {
            detail = `${detail} (${evText})`;
          }
        }

        const rawSev = pickString(item, ['severity', 'level', 'status'])?.toLowerCase();
        let severity: SignalSeverity = severityForVerdict(verdict);
        if (typeof weight === 'number' && weight < 0) {
          severity = 'safe';
        } else if (rawSev === 'safe' || rawSev === 'clean' || rawSev === 'pass') {
          severity = 'safe';
        } else if (rawSev === 'warning' || rawSev === 'medium' || rawSev === 'suspicious') {
          severity = 'warning';
        } else if (rawSev === 'danger' || rawSev === 'high' || rawSev === 'critical' || rawSev === 'malicious') {
          severity = 'danger';
        } else if (rawSev === 'info' || rawSev === 'unknown') {
          severity = verdict === 'Safe' ? 'safe' : 'info';
        }

        signals.push({
          label,
          code,
          severity,
          detail,
          weight,
          dataset,
          sourceClass,
          entityValue,
        });
      } else if (typeof item === 'string' && item.trim()) {
        signals.push({ label: item.trim(), severity: severityForVerdict(verdict), detail: item.trim() });
      }
    }
  }

  const reasonLists = [raw.reason_codes, raw.reasonCodes, raw.reasons, raw.flags, raw.categories, raw.tags];
  for (const list of reasonLists) {
    if (Array.isArray(list)) {
      for (const entry of list) {
        if (typeof entry === 'string' && entry.trim()) {
          const clean = entry.trim();
          const alreadyRepresented = signals.some(
            (s) => s.code === clean || s.label.toLowerCase() === clean.toLowerCase(),
          );
          if (!alreadyRepresented) {
            const known = KNOWN_REASON_DESCRIPTIONS[clean];
            signals.push({
              label: known?.title ?? humanizeCode(clean),
              code: clean,
              severity: severityForVerdict(verdict),
              detail: known ? known.describe({}) : `Reason code: ${clean}`,
            });
          }
        }
      }
    }
  }

  if (signals.length === 0) {
    signals.push({
      label: `${verdict} Classification`,
      severity: severityForVerdict(verdict),
      detail:
        verdict === 'Unknown'
          ? 'No definitive threat feed match or historical record was returned.'
          : `Upstream classification returned ${verdict.toLowerCase()} status.`,
    });
  }

  return signals.slice(0, 16);
}

/**
 * Extracts rich BeWary v1/url entity graph, connections, datasets, and informative metadata.
 */
function extractBeWaryUrlContext(
  raw: JsonRecord,
  target: string,
  verdict: Verdict,
  score: number | null,
): {
  connections: ReportConnection[];
  datasetsChecked: DatasetCoverage[];
  metadata: Record<string, string | number | boolean>;
  entityLookup: Map<string, JsonRecord>;
  generatedSummary?: string;
} {
  const entitiesRaw = Array.isArray(raw.entities) ? raw.entities : [];
  const entityLookup = new Map<string, JsonRecord>();
  const connections: ReportConnection[] = [];
  const datasetMap = new Map<string, boolean>();
  const metadata: Record<string, string | number | boolean> = {};

  for (const item of entitiesRaw) {
    if (isRecord(item) && typeof item.id === 'string') {
      entityLookup.set(item.id, item);
    }
  }

  const pScam = pickNumber(raw, ['p_scam']);
  if (typeof pScam === 'number') {
    metadata.scam_probability = `${(pScam * 100).toFixed(1)}%`;
  }
  const engine = pickString(raw, ['engine']);
  if (engine) metadata.engine = engine;
  const requestId = pickString(raw, ['request_id']);
  if (requestId) metadata.request_id = requestId;
  const cached = pickBoolean(raw, ['cached']);
  if (typeof cached === 'boolean') metadata.cached = cached;

  let urlEntity: JsonRecord | undefined;
  let domainEntity: JsonRecord | undefined;

  for (const item of entitiesRaw) {
    if (!isRecord(item)) continue;
    if (item.type === 'url' && !urlEntity) urlEntity = item;
    if (item.type === 'domain' && !domainEntity) domainEntity = item;

    if (Array.isArray(item.datasets)) {
      for (const ds of item.datasets) {
        if (isRecord(ds) && typeof ds.dataset === 'string') {
          const prev = datasetMap.get(ds.dataset) ?? false;
          datasetMap.set(ds.dataset, prev || Boolean(ds.in_coverage));
        }
      }
    }
  }

  // 1. URL Entity Connection
  if (urlEntity) {
    const facts = isRecord(urlEntity.facts) ? urlEntity.facts : {};
    const urlVal = pickString(urlEntity, ['normalized', 'value']) ?? target;
    const urlVerdict = mapVerdictString(pickString(urlEntity, ['verdict'])) ?? verdict;
    const scheme = pickString(facts, ['scheme']);
    const finalUrl = pickString(facts, ['final_url']);
    const shortener = pickBoolean(facts, ['shortener']);
    const redirectResolved = pickBoolean(facts, ['redirect_resolved']);

    if (scheme) metadata.scheme = scheme.toUpperCase();
    if (finalUrl) metadata.final_url = finalUrl;
    if (typeof shortener === 'boolean') metadata.url_shortener = shortener;
    if (typeof redirectResolved === 'boolean') metadata.redirect_resolved = redirectResolved;

    const detailParts: string[] = [];
    if (scheme) detailParts.push(`Scheme: ${scheme.toUpperCase()}`);
    if (typeof shortener === 'boolean') detailParts.push(shortener ? 'Link shortener' : 'Direct link');
    if (finalUrl && finalUrl !== urlVal) detailParts.push(`Final URL: ${finalUrl}`);

    connections.push({
      id: pickString(urlEntity, ['id']) ?? 'e1',
      type: 'URL Target',
      value: urlVal,
      relation: 'Submitted link',
      verdict: urlVerdict,
      detail: detailParts.join(' · ') || undefined,
    });

    if (Array.isArray(facts.redirect_chain) && facts.redirect_chain.length > 0) {
      facts.redirect_chain.forEach((hop, idx) => {
        if (typeof hop === 'string' && hop.trim()) {
          connections.push({
            id: `redirect-${idx}`,
            type: 'Redirect Hop',
            value: hop.trim(),
            relation: `Redirect #${idx + 1}`,
          });
        }
      });
    }
  }

  // 2. Connected Domain Entity
  let domainName: string | undefined;
  let domainStatus: string | undefined;
  let domainAgeDays: number | undefined;
  let domainRegistered: boolean | undefined;
  let registrar: string | undefined;
  let tldAbuse: string | undefined;
  let tld: string | undefined;
  let lookalikeBrand: string | undefined;
  let lookalikeTech: string | undefined;
  let networkIp: string | undefined;
  let networkOrg: string | undefined;
  let networkAsn: number | undefined;
  let dnsResolves: boolean | undefined;
  let allowlisted: boolean | undefined;

  if (domainEntity) {
    const facts = isRecord(domainEntity.facts) ? domainEntity.facts : {};
    domainName = pickString(domainEntity, ['normalized', 'value']);
    const domainVerdict = mapVerdictString(pickString(domainEntity, ['verdict'])) ?? verdict;
    domainStatus = pickString(facts, ['status']);
    domainAgeDays = pickNumber(facts, ['age_days']);
    domainRegistered = pickBoolean(facts, ['registered']);
    registrar = pickString(facts, ['registrar']);
    tld = pickString(facts, ['tld']);
    tldAbuse = pickString(facts, ['tld_abuse']);
    allowlisted = pickBoolean(facts, ['allowlisted']);
    const listed = pickBoolean(facts, ['listed']);

    if (domainName) metadata.domain = domainName;
    if (domainStatus) metadata.domain_status = domainStatus;
    if (typeof domainRegistered === 'boolean') metadata.registered = domainRegistered;
    if (typeof domainAgeDays === 'number') metadata.domain_age_days = domainAgeDays;
    if (registrar) metadata.registrar = registrar;
    if (tld) metadata.tld = `.${tld}`;
    if (tldAbuse) metadata.tld_abuse_level = tldAbuse;
    if (typeof allowlisted === 'boolean') metadata.allowlisted = allowlisted;
    if (typeof listed === 'boolean') metadata.blocklisted = listed;

    const domainDetails: string[] = [];
    if (domainStatus) domainDetails.push(`Status: ${domainStatus}`);
    if (typeof domainRegistered === 'boolean') {
      domainDetails.push(domainRegistered ? 'Registered' : 'Not currently registered');
    }
    if (typeof domainAgeDays === 'number') {
      domainDetails.push(`Age: ${domainAgeDays.toLocaleString('en-US')} days`);
    }
    if (registrar) domainDetails.push(`Registrar: ${registrar}`);
    if (tld && tldAbuse) domainDetails.push(`.${tld} (${tldAbuse} abuse TLD)`);

    if (domainName) {
      connections.push({
        id: pickString(domainEntity, ['id']) ?? 'e2',
        type: 'Host Domain',
        value: domainName,
        relation: 'Resolves host',
        verdict: domainVerdict,
        detail: domainDetails.join(' · ') || undefined,
      });
    }

    // Lookalike connection
    if (isRecord(facts.lookalike)) {
      lookalikeBrand = pickString(facts.lookalike, ['brand_id']);
      lookalikeTech = pickString(facts.lookalike, ['technique']);
      if (lookalikeBrand) {
        metadata.lookalike_brand = lookalikeBrand;
        if (lookalikeTech) metadata.lookalike_technique = lookalikeTech;
        connections.push({
          id: 'lookalike-brand',
          type: 'Targeted Brand',
          value: lookalikeBrand,
          relation: 'Impersonates brand',
          verdict: 'Malicious',
          detail: lookalikeTech ? `Technique: ${lookalikeTech.replace(/_/g, ' ')}` : undefined,
        });
      }
    }

    // DNS records & connections
    if (isRecord(facts.dns)) {
      dnsResolves = pickBoolean(facts.dns, ['resolves']);
      if (typeof dnsResolves === 'boolean') metadata.dns_resolves = dnsResolves;
      const aRecords = Array.isArray(facts.dns.a)
        ? facts.dns.a.filter((v): v is string => typeof v === 'string')
        : [];
      const nsRecords = Array.isArray(facts.dns.ns)
        ? facts.dns.ns.filter((v): v is string => typeof v === 'string')
        : [];
      const mxRecords = Array.isArray(facts.dns.mx)
        ? facts.dns.mx.filter((v): v is string => typeof v === 'string')
        : [];

      if (aRecords.length > 0) {
        metadata.dns_a_records = aRecords.join(', ');
        for (const ip of aRecords.slice(0, 3)) {
          connections.push({
            id: `dns-a-${ip}`,
            type: 'DNS A Record',
            value: ip,
            relation: 'Resolves to IP',
            detail: nsRecords.length > 0 ? `NS: ${nsRecords[0]}` : undefined,
          });
        }
      }
      if (nsRecords.length > 0) metadata.nameservers = nsRecords.join(', ');
      if (mxRecords.length > 0) metadata.mx_records = mxRecords.join(', ');
    }

    // Network / Hosting connection
    if (isRecord(facts.network)) {
      networkIp = pickString(facts.network, ['ip']);
      networkOrg = pickString(facts.network, ['as_org']);
      networkAsn = pickNumber(facts.network, ['asn']);
      const country = pickString(facts.network, ['country']);
      const hostingType = pickString(facts.network, ['hosting_type']);

      if (networkIp) metadata.network_ip = networkIp;
      if (typeof networkAsn === 'number') metadata.asn = `AS${networkAsn}`;
      if (networkOrg) metadata.network_org = networkOrg;
      if (country) metadata.country = country;
      if (hostingType) metadata.hosting_type = hostingType;

      const netLabel = [
        typeof networkAsn === 'number' ? `AS${networkAsn}` : null,
        networkOrg,
      ]
        .filter(Boolean)
        .join(' · ');

      if (netLabel) {
        const netDetail = [
          networkIp ? `IP: ${networkIp}` : null,
          country ? `Country: ${country}` : null,
          hostingType ? `Type: ${hostingType}` : null,
        ]
          .filter(Boolean)
          .join(' · ');

        connections.push({
          id: 'network-asn',
          type: 'Hosting Network',
          value: netLabel,
          relation: 'Hosted on ASN',
          detail: netDetail || undefined,
        });
      }
    }

    // Archive info
    if (isRecord(facts.archive)) {
      const captured = pickBoolean(facts.archive, ['captured']);
      if (typeof captured === 'boolean') metadata.web_archive_captured = captured;
    }
  }

  // Synthesize an informative human-readable summary if explanation is null
  let generatedSummary: string | undefined;
  if (entitiesRaw.length > 0) {
    const scoreStr = typeof score === 'number' ? `${score}/100 risk` : 'unrated risk';
    const probStr = typeof pScam === 'number' ? `, ${(pScam * 100).toFixed(1)}% scam probability` : '';

    if (verdict === 'Malicious') {
      const hostDesc = domainName
        ? `${domainRegistered === false ? 'unregistered ' : ''}domain ${domainName}`
        : 'this URL';
      const statusNote = domainStatus === 'gone' || dnsResolves === false ? ' (offline / non-resolving DNS)' : '';
      const brandNote = lookalikeBrand
        ? ` impersonating "${lookalikeBrand}"${tld && tldAbuse === 'high' ? ` on high-abuse TLD .${tld}` : ''}`
        : '';
      generatedSummary = `Flagged as Malicious (${scoreStr}${probStr}). Link points to ${hostDesc}${statusNote}${brandNote}. Avoid entering credentials or opening this link.`;
    } else if (verdict === 'Safe') {
      const hostDesc = domainName ?? target;
      const ageNote = typeof domainAgeDays === 'number' ? `, registered ${domainAgeDays.toLocaleString('en-US')} days ago` : '';
      const allowNote = allowlisted ? 'allowlisted ' : '';
      const netNote = networkIp
        ? ` resolving to ${networkIp}${networkOrg ? ` (${networkOrg})` : ''}`
        : '';
      generatedSummary = `Verified Safe (${scoreStr}${probStr}). Targets ${allowNote}domain ${hostDesc} (${domainStatus ?? 'live'}${ageNote})${netNote}.`;
    } else if (verdict === 'Suspicious') {
      generatedSummary = `Flagged as Suspicious (${scoreStr}${probStr}) for ${domainName ?? target}. Review the detected signals and domain connections before proceeding.`;
    } else {
      generatedSummary = `Classified as Unknown (${scoreStr}${probStr}) for ${domainName ?? target} due to insufficient intelligence coverage.`;
    }
  }

  const datasetsChecked: DatasetCoverage[] = Array.from(datasetMap.entries()).map(
    ([dataset, inCoverage]) => ({ dataset, inCoverage }),
  );

  return {
    connections,
    datasetsChecked,
    metadata,
    entityLookup,
    generatedSummary,
  };
}

function extractGenericMetadata(
  raw: JsonRecord,
  hints?: Record<string, string>,
): Record<string, string | number | boolean> {
  const metadata: Record<string, string | number | boolean> = {};

  if (hints) {
    for (const [k, v] of Object.entries(hints)) {
      metadata[k] = v;
    }
  }

  const candidateContainers = [
    raw.metadata,
    raw.details,
    raw.context,
    raw.intel,
    raw.network,
    raw.whois,
    raw.carrier,
  ];

  for (const container of candidateContainers) {
    if (isRecord(container)) {
      for (const [key, value] of Object.entries(container)) {
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          metadata[key] = value;
        }
      }
    }
  }

  const topLevelMetaKeys = [
    'host',
    'domain',
    'registrar',
    'created_at',
    'asn',
    'isp',
    'org',
    'country',
    'carrier',
    'line_type',
    'disposable',
    'free_provider',
    'mx_valid',
    'chain',
    'network',
    'sanctioned',
    'report_count',
    'first_seen',
    'last_seen',
    'request_id',
    'engine',
  ];

  for (const key of topLevelMetaKeys) {
    const val = raw[key];
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      metadata[key] = val;
    }
  }

  return metadata;
}

function buildDefaultSummary(type: CheckType, target: string, verdict: Verdict): string {
  const vectorLabel: Record<CheckType, string> = {
    url: 'URL',
    domain: 'domain',
    email: 'email address',
    phone: 'phone number',
    ip: 'IP address',
    crypto: 'crypto wallet',
  };

  switch (verdict) {
    case 'Safe':
      return `No scam, phishing, or abuse indicators were detected for this ${vectorLabel[type]} (${target}).`;
    case 'Suspicious':
      return `Mixed or elevated risk signals were observed for this ${vectorLabel[type]}. Proceed with caution and verify independently.`;
    case 'Malicious':
      return `High-confidence scam, phishing, or malicious activity indicators matched this ${vectorLabel[type]}. Avoid interaction.`;
    case 'Unknown':
      return `Insufficient intelligence records are currently available to classify this ${vectorLabel[type]} definitively.`;
  }
}

/**
 * Step 3 of backend pipeline: Normalizes raw upstream JSON into a clean TrackX ScanReport.
 */
export function normalizeProviderResponse(
  type: CheckType,
  target: string,
  rawResponse: unknown,
  context: {
    source: 'live' | 'mock';
    durationMs: number;
    rawInput: string;
    detectedHints?: Record<string, string>;
  },
): ScanReport {
  const baseObj = isRecord(rawResponse) ? rawResponse : {};
  const unwrapped = isRecord(baseObj.data)
    ? baseObj.data
    : isRecord(baseObj.result)
      ? baseObj.result
      : baseObj;

  const { verdict, score } = resolveVerdict(unwrapped);
  const { confidence, confidenceScore } = resolveConfidence(unwrapped, verdict);
  const pScamRaw = pickNumber(unwrapped, ['p_scam']);
  const scamProbability =
    typeof pScamRaw === 'number' ? Math.round((pScamRaw <= 1 ? pScamRaw * 100 : pScamRaw) * 10) / 10 : null;

  const reasonCodes = Array.isArray(unwrapped.reason_codes)
    ? unwrapped.reason_codes.filter((c): c is string => typeof c === 'string')
    : undefined;

  const isBeWaryEntityPayload = Array.isArray(unwrapped.entities);

  const bewaryContext = isBeWaryEntityPayload
    ? extractBeWaryUrlContext(unwrapped, target, verdict, score)
    : null;

  const entityLookup = bewaryContext?.entityLookup ?? new Map<string, JsonRecord>();
  const signals = extractSignals(unwrapped, verdict, entityLookup);

  const metadata = {
    ...extractGenericMetadata(unwrapped, context.detectedHints),
    ...(bewaryContext?.metadata ?? {}),
  };

  const summary =
    pickString(unwrapped, ['explanation', 'summary', 'message', 'description', 'reason']) ??
    bewaryContext?.generatedSummary ??
    buildDefaultSummary(type, target, verdict);

  return {
    id: crypto.randomUUID(),
    type,
    target,
    rawInput: context.rawInput,
    verdict,
    score,
    scamProbability,
    confidence,
    confidenceScore,
    summary,
    reasonCodes,
    signals,
    connections: bewaryContext?.connections,
    datasetsChecked: bewaryContext?.datasetsChecked,
    metadata,
    source: context.source,
    checkedAt: pickString(unwrapped, ['checked_at']) ?? new Date().toISOString(),
    durationMs: context.durationMs,
    rawResponse,
  };
}
