import type { CheckType, ProviderStatus } from '../src/types/trackx.ts';

export interface VectorAdapterConfig {
  type: CheckType;
  label: string;
  envTokenName: string;
  endpointPattern: string;
  buildRequest: (
    target: string,
    token: string,
    options?: { chain?: string },
  ) => {
    url: string;
    headers: Record<string, string>;
    method: 'GET' | 'POST';
    body?: string;
  };
}

function getBaseUrl(): string {
  const configured = process.env.BEWARY_API_BASE_URL?.trim();
  return (configured && configured.length > 0 ? configured : 'https://api.bewary.app').replace(/\/+$/, '');
}

function resolveToken(envVarName: string): string {
  const dedicated = process.env[envVarName]?.trim();
  if (dedicated && dedicated.length > 0) {
    return dedicated;
  }
  const shared = process.env.BEWARY_API_KEY?.trim();
  return shared && shared.length > 0 ? shared : '';
}

function buildCustomOrDefaultUrl(overrideEnv: string, defaultPath: string, target: string): string {
  const override = process.env[overrideEnv]?.trim();
  if (override && override.length > 0) {
    const encoded = encodeURIComponent(target);
    if (/\{(target|email|number|phone|ip|address|host)\}/.test(override)) {
      return override.replace(/\{(target|email|number|phone|ip|address|host)\}/g, encoded);
    }
    const separator = override.includes('?') ? '&' : '?';
    return `${override}${separator}q=${encoded}`;
  }
  return `${getBaseUrl()}${defaultPath}`;
}

/**
 * Step 2 of backend pipeline: Per-vector API orchestration adapters.
 * Each check vector reads its own .env Bearer token and has an isolated request builder
 * so you can adjust URL paths, query parameters, or auth headers independently.
 */
export const VECTOR_ADAPTERS: Record<CheckType, VectorAdapterConfig> = {
  url: {
    type: 'url',
    label: 'Link / URL',
    envTokenName: 'BEWARY_URL_TOKEN',
    endpointPattern: 'GET /v1/url?u={url}',
    buildRequest: (target, token) => ({
      method: 'GET',
      url: `${getBaseUrl()}/v1/url?u=${encodeURIComponent(target)}`,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    }),
  },
  domain: {
    type: 'domain',
    label: 'Domain',
    envTokenName: 'BEWARY_DOMAIN_TOKEN',
    endpointPattern: 'GET /v1/domain/{host}',
    buildRequest: (target, token) => ({
      method: 'GET',
      url: `${getBaseUrl()}/v1/domain/${encodeURIComponent(target)}`,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    }),
  },
  email: {
    type: 'email',
    label: 'Email Address',
    envTokenName: 'BEWARY_EMAIL_TOKEN',
    endpointPattern: 'GET /v1/email/{email}',
    buildRequest: (target, token) => ({
      method: 'GET',
      url: buildCustomOrDefaultUrl('BEWARY_EMAIL_ENDPOINT', `/v1/email/${encodeURIComponent(target)}`, target),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    }),
  },
  phone: {
    type: 'phone',
    label: 'Phone Number',
    envTokenName: 'BEWARY_PHONE_TOKEN',
    endpointPattern: 'GET /v1/phone/{number}',
    buildRequest: (target, token) => ({
      method: 'GET',
      url: buildCustomOrDefaultUrl('BEWARY_PHONE_ENDPOINT', `/v1/phone/${encodeURIComponent(target)}`, target),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    }),
  },
  ip: {
    type: 'ip',
    label: 'IP Address',
    envTokenName: 'BEWARY_IP_TOKEN',
    endpointPattern: 'GET /v1/ip/{address}',
    buildRequest: (target, token) => ({
      method: 'GET',
      url: buildCustomOrDefaultUrl('BEWARY_IP_ENDPOINT', `/v1/ip/${encodeURIComponent(target)}`, target),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    }),
  },
  crypto: {
    type: 'crypto',
    label: 'Crypto Wallet',
    envTokenName: 'BEWARY_CRYPTO_TOKEN',
    endpointPattern: 'GET /v1/wallet/{chain}/{address}',
    buildRequest: (target, token, options) => {
      const chain = options?.chain ?? 'eth';
      const override = process.env.BEWARY_CRYPTO_ENDPOINT?.trim();
      const url =
        override && override.length > 0
          ? override
              .replace('{chain}', encodeURIComponent(chain))
              .replace('{address}', encodeURIComponent(target))
              .replace('{target}', encodeURIComponent(target))
          : `${getBaseUrl()}/v1/wallet/${encodeURIComponent(chain)}/${encodeURIComponent(target)}`;

      return {
        method: 'GET',
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      };
    },
  },
};

export function getProvidersStatus(): ProviderStatus[] {
  return (Object.keys(VECTOR_ADAPTERS) as CheckType[]).map((type) => {
    const adapter = VECTOR_ADAPTERS[type];
    const token = resolveToken(adapter.envTokenName);
    return {
      type: adapter.type,
      label: adapter.label,
      configured: token.length > 0,
      endpointPattern: adapter.endpointPattern,
      envTokenName: adapter.envTokenName,
    };
  });
}

/**
 * Editable mock response fixtures used automatically when a vector's .env token
 * is not configured yet (or when Demo Simulation is enabled in the UI).
 * Covers all 4 verdicts (Safe, Suspicious, Malicious, Unknown) for every vector.
 */
export function buildMockResponse(type: CheckType, target: string): Record<string, unknown> {
  const lower = target.toLowerCase();

  const isMaliciousPattern =
    lower.includes('scam') ||
    lower.includes('phish') ||
    lower.includes('malware') ||
    lower.includes('drain') ||
    lower.includes('fake') ||
    lower.includes('paypal-login') ||
    lower.includes('198.51.100.66') ||
    lower.includes('0xdead') ||
    lower.includes('9000999');

  const isSuspiciousPattern =
    lower.includes('suspicious') ||
    lower.includes('verify-login') ||
    lower.includes('promo') ||
    lower.includes('temp') ||
    lower.includes('.xyz') ||
    lower.includes('.top') ||
    lower.includes('203.0.113.') ||
    lower.includes('5550199');

  const isUnknownPattern =
    lower.includes('unknown') ||
    lower.includes('unlisted') ||
    lower.includes('new-domain') ||
    lower.includes('192.0.2.');

  const simulatedVerdict = isMaliciousPattern
    ? 'malicious'
    : isSuspiciousPattern
      ? 'suspicious'
      : isUnknownPattern
        ? 'unknown'
        : 'safe';

  const scoreByVerdict: Record<string, number | null> = {
    safe: 0,
    suspicious: 58,
    malicious: 91,
    unknown: null,
  };

  const basePayload = {
    simulated: true,
    vector: type,
    target,
    verdict: simulatedVerdict,
    score: scoreByVerdict[simulatedVerdict],
    confidence: simulatedVerdict === 'unknown' ? 'low' : simulatedVerdict === 'suspicious' ? 'medium' : 'high',
  };

  if (type === 'url') {
    let parsedHost = 'example.com';
    let scheme = 'https';
    try {
      const u = new URL(target);
      parsedHost = u.hostname;
      scheme = u.protocol.replace(':', '');
    } catch {
      // Keep fallback
    }
    const tld = parsedHost.split('.').pop() ?? 'com';
    const nowIso = new Date().toISOString();

    if (simulatedVerdict === 'malicious') {
      return {
        schema_version: '1.21.0',
        request_id: 'mock_url_scam_01',
        checked_at: nowIso,
        engine: 'bewary-engine/3.0.0',
        verdict: 'scam',
        p_scam: 0.9116,
        risk_score: 91,
        confidence: 1.0,
        reason_codes: ['DOMAIN_BRAND_ON_ABUSED_TLD', 'DOMAIN_LOOKALIKE_BRAND_WORD'],
        entities: [
          {
            id: 'e1',
            type: 'url',
            value: target,
            normalized: target,
            role: 'link_target',
            verdict: 'scam',
            p_scam: 0.9116,
            risk_score: 91,
            facts: { scheme, host: 'e2', final_url: target, shortener: false, redirect_resolved: true },
            related: ['e2'],
          },
          {
            id: 'e2',
            type: 'domain',
            value: parsedHost,
            normalized: parsedHost,
            role: 'link_target',
            verdict: 'scam',
            p_scam: 0.9116,
            risk_score: 91,
            facts: {
              tld,
              tld_abuse: 'high',
              status: 'gone',
              registered: false,
              dns: { resolves: false, a: null, mx: null, ns: null },
              lookalike: { brand_id: 'paypal', technique: 'brand_word' },
              allowlisted: false,
            },
            datasets: [
              { dataset: 'brand_registry', in_coverage: true },
              { dataset: 'threat_feeds', in_coverage: true },
              { dataset: 'dns', in_coverage: true },
            ],
          },
        ],
        signals: [
          {
            code: 'DOMAIN_BRAND_ON_ABUSED_TLD',
            entity: 'e2',
            severity: 'high',
            weight: 55.0,
            source_class: 'heuristic',
            dataset: 'brand_registry',
            evidence: { brand_id: 'paypal', tld },
          },
          {
            code: 'DOMAIN_LOOKALIKE_BRAND_WORD',
            entity: 'e2',
            severity: 'medium',
            weight: 35.0,
            source_class: 'heuristic',
            dataset: 'brand_registry',
            evidence: {},
          },
        ],
        explanation: null,
      };
    }

    if (simulatedVerdict === 'suspicious') {
      return {
        schema_version: '1.21.0',
        request_id: 'mock_url_suspicious_01',
        checked_at: nowIso,
        engine: 'bewary-engine/3.0.0',
        verdict: 'suspicious',
        p_scam: 0.56,
        risk_score: 56,
        confidence: 0.72,
        reason_codes: ['DOMAIN_NEWLY_REGISTERED'],
        entities: [
          {
            id: 'e1',
            type: 'url',
            value: target,
            normalized: target,
            role: 'link_target',
            verdict: 'suspicious',
            p_scam: 0.56,
            risk_score: 56,
            facts: { scheme, host: 'e2', final_url: target, shortener: false, redirect_resolved: true },
            related: ['e2'],
          },
          {
            id: 'e2',
            type: 'domain',
            value: parsedHost,
            normalized: parsedHost,
            role: 'link_target',
            verdict: 'suspicious',
            facts: {
              tld,
              tld_abuse: 'elevated',
              status: 'live',
              registered: true,
              age_days: 9,
              dns: { resolves: true, a: ['203.0.113.45'] },
              allowlisted: false,
            },
            datasets: [
              { dataset: 'registration', in_coverage: true },
              { dataset: 'dns', in_coverage: true },
            ],
          },
        ],
        signals: [
          {
            code: 'DOMAIN_NEWLY_REGISTERED',
            entity: 'e2',
            severity: 'medium',
            weight: 35.0,
            source_class: 'heuristic',
            dataset: 'registration',
            evidence: { age_days: 9, tld },
          },
        ],
        explanation: null,
      };
    }

    if (simulatedVerdict === 'unknown') {
      return {
        schema_version: '1.21.0',
        request_id: 'mock_url_unknown_01',
        checked_at: nowIso,
        engine: 'bewary-engine/3.0.0',
        verdict: 'unknown',
        p_scam: null,
        risk_score: null,
        confidence: 0.25,
        reason_codes: [],
        entities: [
          {
            id: 'e1',
            type: 'url',
            value: target,
            normalized: target,
            role: 'link_target',
            verdict: 'unknown',
            facts: { scheme, host: 'e2', final_url: target, shortener: false },
            related: ['e2'],
          },
          {
            id: 'e2',
            type: 'domain',
            value: parsedHost,
            normalized: parsedHost,
            role: 'link_target',
            verdict: 'unknown',
            facts: { tld, status: 'unknown', dns: { resolves: false } },
            datasets: [{ dataset: 'threat_feeds', in_coverage: false }],
          },
        ],
        signals: [],
        explanation: null,
      };
    }

    return {
      schema_version: '1.21.0',
      request_id: 'mock_url_safe_01',
      checked_at: nowIso,
      engine: 'bewary-engine/3.0.0',
      verdict: 'safe',
      p_scam: 0.0,
      risk_score: 0,
      confidence: 1.0,
      reason_codes: ['DOMAIN_ALLOWLISTED'],
      entities: [
        {
          id: 'e1',
          type: 'url',
          value: target,
          normalized: target,
          role: 'link_target',
          verdict: 'safe',
          p_scam: 0.0,
          risk_score: 0,
          facts: { scheme, host: 'e2', final_url: target, shortener: false, redirect_resolved: true },
          related: ['e2'],
        },
        {
          id: 'e2',
          type: 'domain',
          value: parsedHost,
          normalized: parsedHost,
          role: 'link_target',
          verdict: 'safe',
          p_scam: 0.0,
          risk_score: 0,
          facts: {
            tld,
            tld_abuse: 'low',
            age_days: 8226,
            registrar: 'RegistrarSafe, LLC',
            dns: { resolves: true, a: ['57.144.244.34'], ns: ['a.ns.instagram.com'] },
            network: { ip: '57.144.244.34', asn: 32934, as_org: 'FACEBOOK - Meta Platforms, Inc., US', country: 'IE', hosting_type: 'datacenter' },
            status: 'live',
            allowlisted: true,
            registered: true,
          },
          datasets: [
            { dataset: 'registration', in_coverage: true },
            { dataset: 'dns', in_coverage: true },
            { dataset: 'brand_registry', in_coverage: true },
            { dataset: 'threat_feeds', in_coverage: true },
          ],
        },
      ],
      signals: [
        {
          code: 'DOMAIN_ALLOWLISTED',
          entity: 'e2',
          severity: 'info',
          weight: -60.0,
          source_class: 'first_party',
          dataset: 'brand_registry',
          evidence: {},
        },
      ],
      explanation: null,
    };
  }

  if (type === 'domain') {
    if (simulatedVerdict === 'malicious') {
      return {
        ...basePayload,
        summary: 'Domain is flagged for active scam distribution and lookalike brand abuse.',
        signals: [
          { label: 'Lookalike Domain Abuse', severity: 'danger', detail: 'Typo-squatting structure targeting financial services.' },
          { label: 'Blacklist Presence', severity: 'danger', detail: 'Listed on 4 active phishing blocklists.' },
        ],
        metadata: { domain_age_days: 4, registrar: 'Unverified Offshore Registrar', mx_records: false },
      };
    }
    if (simulatedVerdict === 'suspicious') {
      return {
        ...basePayload,
        summary: 'Newly registered domain with privacy-shielded WHOIS and anomalous DNS records.',
        signals: [
          { label: 'Recent Registration', severity: 'warning', detail: 'Domain registered less than 14 days ago.' },
          { label: 'No DMARC Policy', severity: 'warning', detail: 'Missing domain email authentication policy.' },
        ],
        metadata: { domain_age_days: 9, registrar: 'Namecheap, Inc.', mx_records: true },
      };
    }
    if (simulatedVerdict === 'unknown') {
      return {
        ...basePayload,
        summary: 'Domain has insufficient telemetry to assign a Safe or Malicious classification.',
        signals: [
          { label: 'Sparse DNS Telemetry', severity: 'info', detail: 'Insufficient historical passive DNS observations.' },
        ],
        metadata: { domain_age_days: 'Unknown', mx_records: false },
      };
    }
    return {
      ...basePayload,
      summary: 'Established domain with longstanding clean reputation and valid DNS authentication.',
      signals: [
        { label: 'Established Domain Age', severity: 'safe', detail: 'Active domain history exceeding 10 years.' },
        { label: 'Authenticated DNS', severity: 'safe', detail: 'Valid SPF, DMARC, and clean CT logs.' },
      ],
      metadata: { domain_age_days: 4820, registrar: 'MarkMonitor Inc.', mx_records: true },
    };
  }

  if (type === 'email') {
    if (simulatedVerdict === 'malicious') {
      return {
        ...basePayload,
        summary: 'Email address is associated with reported advance-fee and impersonation scams.',
        signals: [
          { label: 'Reported Scam Sender', severity: 'danger', detail: 'Matched multiple consumer fraud complaints.' },
          { label: 'Spoofed Display Pattern', severity: 'danger', detail: 'Domain lacks valid DMARC enforcement.' },
        ],
        metadata: { disposable: true, free_provider: false, mx_valid: true, breach_hits: 3 },
      };
    }
    if (simulatedVerdict === 'suspicious') {
      return {
        ...basePayload,
        summary: 'Address uses a disposable or temporary mail provider commonly seen in automated signups.',
        signals: [
          { label: 'Disposable Email Provider', severity: 'warning', detail: 'Domain operates temporary throwaway inboxes.' },
        ],
        metadata: { disposable: true, free_provider: true, mx_valid: true, breach_hits: 0 },
      };
    }
    if (simulatedVerdict === 'unknown') {
      return {
        ...basePayload,
        summary: 'No prior abuse reports or domain reputation warnings found for this email address.',
        signals: [
          { label: 'No Prior Sightings', severity: 'info', detail: 'Address has not appeared in public intelligence feeds.' },
        ],
        metadata: { disposable: false, free_provider: false, mx_valid: true },
      };
    }
    return {
      ...basePayload,
      summary: 'Valid email address on a reputable domain with authenticated mail servers.',
      signals: [
        { label: 'Valid MX & DMARC', severity: 'safe', detail: 'Mail exchange records verified and non-disposable.' },
        { label: 'Clean Sender Reputation', severity: 'safe', detail: 'No spam trap or fraud reports found.' },
      ],
      metadata: { disposable: false, free_provider: false, mx_valid: true, breach_hits: 0 },
    };
  }

  if (type === 'phone') {
    if (simulatedVerdict === 'malicious') {
      return {
        ...basePayload,
        summary: 'Number is linked to high-volume smishing and impersonation fraud reports.',
        signals: [
          { label: 'FCC / FTC Fraud Reports', severity: 'danger', detail: 'Multiple complaints for bank impersonation SMS lures.' },
          { label: 'High-Risk VoIP Block', severity: 'warning', detail: 'Originates from disposable virtual number pool.' },
        ],
        metadata: { line_type: 'VoIP', carrier: 'Virtual Cloud Carrier', report_count: 42 },
      };
    }
    if (simulatedVerdict === 'suspicious') {
      return {
        ...basePayload,
        summary: 'Virtual VoIP number with elevated unsolicited messaging indicators.',
        signals: [
          { label: 'VoIP Number Pool', severity: 'warning', detail: 'Non-fixed VoIP line often used in bulk outreach.' },
        ],
        metadata: { line_type: 'VoIP', carrier: 'Bandwidth Wholesale', report_count: 3 },
      };
    }
    if (simulatedVerdict === 'unknown') {
      return {
        ...basePayload,
        summary: 'Carrier metadata is unavailable and no complaint records exist for this number.',
        signals: [
          { label: 'Unverified Carrier Range', severity: 'info', detail: 'Number block not indexed in current complaint feeds.' },
        ],
        metadata: { line_type: 'Unknown', report_count: 0 },
      };
    }
    return {
      ...basePayload,
      summary: 'Standard carrier line with zero scam or spam complaint history.',
      signals: [
        { label: 'Verified Mobile Carrier', severity: 'safe', detail: 'Registered to a standard MNO carrier range.' },
        { label: 'Zero Complaint Reports', severity: 'safe', detail: 'No FTC or community scam reports recorded.' },
      ],
      metadata: { line_type: 'Mobile', carrier: 'AT&T Mobility', report_count: 0 },
    };
  }

  if (type === 'ip') {
    if (simulatedVerdict === 'malicious') {
      return {
        ...basePayload,
        summary: 'IP address is actively hosting phishing kits and command-and-control traffic.',
        signals: [
          { label: 'Active C2 / Phishing Host', severity: 'danger', detail: 'Observed serving credential phishing payloads in the last 24h.' },
          { label: 'Bulletproof ASN Risk', severity: 'warning', detail: 'Autonomous system associated with high abuse density.' },
        ],
        metadata: { asn: 'AS209999', org: 'High-Risk Hosting Ltd', country: 'Unknown', proxy: true },
      };
    }
    if (simulatedVerdict === 'suspicious') {
      return {
        ...basePayload,
        summary: 'IP belongs to a commercial VPN / anonymizing exit node with elevated abuse noise.',
        signals: [
          { label: 'Anonymous Proxy / VPN', severity: 'warning', detail: 'Shared exit node commonly used for automated scraping.' },
        ],
        metadata: { asn: 'AS9009', org: 'M247 Europe', country: 'NL', proxy: true },
      };
    }
    if (simulatedVerdict === 'unknown') {
      return {
        ...basePayload,
        summary: 'IP block currently lacks threat telemetry or active reputation signals.',
        signals: [
          { label: 'Unrated Address Block', severity: 'info', detail: 'No recent malicious or verified infrastructure records.' },
        ],
        metadata: { asn: 'AS64496', org: 'Documentation / Reserved Range', proxy: false },
      };
    }
    return {
      ...basePayload,
      summary: 'Clean infrastructure IP operated by a verified public cloud or DNS provider.',
      signals: [
        { label: 'Trusted Infrastructure', severity: 'safe', detail: 'Operated by a verified major network provider.' },
        { label: 'No Abuse Reports', severity: 'safe', detail: 'Zero active malware or scanner detections.' },
      ],
      metadata: { asn: 'AS15169', org: 'Google LLC', country: 'US', proxy: false },
    };
  }

  // crypto
  if (simulatedVerdict === 'malicious') {
    return {
      ...basePayload,
      summary: 'Wallet address is linked to confirmed drainer contracts and OFAC/scam watchlists.',
      signals: [
        { label: 'Confirmed Scam / Drainer', severity: 'danger', detail: 'Associated with reported wallet-draining and rug-pull outflows.' },
        { label: 'Sanctions / Watchlist Hit', severity: 'danger', detail: 'Flagged across community & compliance blocklists.' },
      ],
      metadata: { sanctioned: true, flagged_tx_count: 187, cluster: 'Confirmed Phishing Drainer' },
    };
  }
  if (simulatedVerdict === 'suspicious') {
    return {
      ...basePayload,
      summary: 'Wallet shows proximity to high-risk mixer interactions and unverified token approvals.',
      signals: [
        { label: 'Indirect Mixer Exposure', severity: 'warning', detail: 'Received funds within 2 hops of an obfuscation service.' },
      ],
      metadata: { sanctioned: false, flagged_tx_count: 2, cluster: 'Elevated Counterparty Risk' },
    };
  }
  if (simulatedVerdict === 'unknown') {
    return {
      ...basePayload,
      summary: 'Wallet address has zero indexed fraud labels or historical watchlist matches.',
      signals: [
        { label: 'Unlabeled On-Chain Address', severity: 'info', detail: 'No scam complaints or verified exchange tags found.' },
      ],
      metadata: { sanctioned: false, flagged_tx_count: 0, cluster: 'Unlabeled Address' },
    };
  }
  return {
    ...basePayload,
    summary: 'Wallet address has clean on-chain history with zero scam or sanctions flags.',
    signals: [
      { label: 'Clean Watchlist Screening', severity: 'safe', detail: 'Zero hits across OFAC, Chainabuse, and scam feeds.' },
    ],
    metadata: { sanctioned: false, flagged_tx_count: 0, cluster: 'No Risk Indicators' },
  };
}

export interface OrchestrationOutput {
  rawJson: unknown;
  source: 'live' | 'mock';
  durationMs: number;
}

/**
 * Orchestrates either a live upstream API call using the vector's .env Bearer token
 * or falls back cleanly to the editable mock fixture when unconfigured or requested.
 */
export async function orchestrateCheck(
  type: CheckType,
  normalizedTarget: string,
  options?: { forceMock?: boolean; chain?: string },
): Promise<OrchestrationOutput> {
  const adapter = VECTOR_ADAPTERS[type];
  const token = resolveToken(adapter.envTokenName);
  const startedAt = Date.now();

  if (options?.forceMock || token.length === 0) {
    const rawJson = buildMockResponse(type, normalizedTarget);
    return {
      rawJson,
      source: 'mock',
      durationMs: Math.max(12, Date.now() - startedAt),
    };
  }

  const req = adapter.buildRequest(normalizedTarget, token, { chain: options?.chain });
  const response = await fetch(req.url, {
    method: req.method,
    headers: req.headers,
    body: req.body,
    signal: AbortSignal.timeout(10000),
  });

  const textBody = await response.text();
  let parsedJson: unknown;
  try {
    parsedJson = textBody ? JSON.parse(textBody) : {};
  } catch {
    parsedJson = { rawText: textBody };
  }

  if (!response.ok) {
    const upstreamMsg =
      typeof parsedJson === 'object' &&
      parsedJson !== null &&
      'message' in parsedJson &&
      typeof (parsedJson as Record<string, unknown>).message === 'string'
        ? (parsedJson as Record<string, unknown>).message
        : `Upstream provider returned HTTP ${response.status}.`;
    throw new Error(String(upstreamMsg));
  }

  return {
    rawJson: parsedJson,
    source: 'live',
    durationMs: Date.now() - startedAt,
  };
}
