import net from 'node:net';
import type { CheckType } from '../src/types/trackx.ts';

export interface ValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
  detectedHints?: Record<string, string>;
}

const VALID_CHECK_TYPES = new Set<CheckType>([
  'url',
  'domain',
  'email',
  'phone',
  'ip',
  'crypto',
]);

export function isCheckType(value: string): value is CheckType {
  return VALID_CHECK_TYPES.has(value as CheckType);
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0'
  ) {
    return true;
  }

  if (net.isIPv4(host)) {
    const parts = host.split('.').map(Number);
    if (parts.length !== 4) return false;
    const [a, b] = parts;
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  if (net.isIPv6(host)) {
    if (host === '::1' || host === '::') return true;
    if (host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
      return true;
    }
  }

  return false;
}

function validateUrl(raw: string): ValidationResult {
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      normalized: raw,
      error: 'Enter a valid http:// or https:// URL (for example, https://example.com).',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalized: raw,
      error: 'Only http:// and https:// URLs are supported.',
    };
  }

  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return {
      valid: false,
      normalized: raw,
      error: 'URL must include a valid public hostname.',
    };
  }

  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return {
      valid: false,
      normalized: raw,
      error: 'Localhost and private network URLs cannot be scanned.',
    };
  }

  return {
    valid: true,
    normalized: parsed.toString(),
    detectedHints: { host: parsed.hostname.toLowerCase(), protocol: parsed.protocol.replace(':', '') },
  };
}

function validateDomain(raw: string): ValidationResult {
  let cleaned = raw.trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//i, '');
  cleaned = cleaned.split('/')[0] ?? cleaned;
  cleaned = cleaned.split('?')[0] ?? cleaned;
  cleaned = cleaned.split('#')[0] ?? cleaned;
  cleaned = cleaned.replace(/:\d+$/, '');
  cleaned = cleaned.replace(/\.$/, '');

  const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
  if (!domainRegex.test(cleaned) || cleaned.length > 253) {
    return {
      valid: false,
      normalized: raw,
      error: 'Enter a valid domain name (for example, instagram.com).',
    };
  }

  if (isPrivateOrLocalHostname(cleaned)) {
    return {
      valid: false,
      normalized: raw,
      error: 'Local or reserved domains cannot be checked.',
    };
  }

  const parts = cleaned.split('.');
  return {
    valid: true,
    normalized: cleaned,
    detectedHints: { tld: `.${parts[parts.length - 1] ?? ''}` },
  };
}

function validateEmail(raw: string): ValidationResult {
  const cleaned = raw.trim();
  const emailRegex = /^[^\s@<>()[\]\\,;:\s"]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

  if (!emailRegex.test(cleaned) || cleaned.length > 254) {
    return {
      valid: false,
      normalized: raw,
      error: 'Enter a valid email address (for example, support@domain.com).',
    };
  }

  const [localPart, domainPart] = cleaned.split('@');
  const normalized = `${localPart}@${(domainPart ?? '').toLowerCase()}`;
  return {
    valid: true,
    normalized,
    detectedHints: { domain: (domainPart ?? '').toLowerCase() },
  };
}

function validatePhone(raw: string): ValidationResult {
  const digitsOnly = raw.trim().replace(/\D/g, '');

  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return {
      valid: false,
      normalized: raw,
      error: 'Enter a valid phone number with 7 to 15 digits (include country code like +14155552671).',
    };
  }

  return {
    valid: true,
    normalized: `+${digitsOnly}`,
    detectedHints: { digits: String(digitsOnly.length) },
  };
}

function validateIp(raw: string): ValidationResult {
  const cleaned = raw.trim().replace(/^\[|\]$/g, '');
  const version = net.isIP(cleaned);

  if (version === 0) {
    return {
      valid: false,
      normalized: raw,
      error: 'Enter a valid IPv4 or IPv6 address (for example, 8.8.8.8).',
    };
  }

  return {
    valid: true,
    normalized: cleaned.toLowerCase(),
    detectedHints: {
      ipVersion: version === 4 ? 'IPv4' : 'IPv6',
      scope: isPrivateOrLocalHostname(cleaned) ? 'Private / Reserved' : 'Public',
    },
  };
}

function detectWalletNetwork(address: string): { network: string; defaultChain: string } | null {
  if (/^0x[a-fA-F0-9]{40}$/.test(address)) return { network: 'Ethereum / EVM', defaultChain: 'eth' };
  if (/^(1|3)[a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address)) return { network: 'Bitcoin (Legacy/P2SH)', defaultChain: 'btc' };
  if (/^bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{25,62}$/i.test(address)) return { network: 'Bitcoin (Bech32)', defaultChain: 'btc' };
  if (/^T[a-km-zA-HJ-NP-Z1-9]{33}$/.test(address)) return { network: 'Tron (TRC-20)', defaultChain: 'trx' };
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) return { network: 'Solana / Base58', defaultChain: 'sol' };
  return null;
}

function validateCrypto(raw: string, requestedChain?: string): ValidationResult {
  const cleaned = raw.trim();
  const detected = detectWalletNetwork(cleaned);

  if (!detected) {
    return {
      valid: false,
      normalized: raw,
      error: 'Enter a valid wallet address (Bitcoin, Ethereum/EVM 0x..., Solana, or Tron).',
    };
  }

  let chain = detected.defaultChain;
  if (typeof requestedChain === 'string' && requestedChain.trim().length > 0) {
    const cleanChain = requestedChain.trim().toLowerCase();
    if (!/^[a-z0-9-]{2,16}$/.test(cleanChain)) {
      return {
        valid: false,
        normalized: raw,
        error: 'Chain must be a valid short identifier (e.g. eth, btc, sol, bsc, trx).',
      };
    }
    chain = cleanChain;
  }

  return {
    valid: true,
    normalized: cleaned,
    detectedHints: { network: detected.network, chain },
  };
}

/**
 * Step 1 of backend pipeline: Validation & normalization per vector.
 * Edit individual validators above if your upstream API expects a specific format.
 */
export function validateAndNormalizeTarget(
  type: CheckType,
  rawInput: unknown,
  options?: { chain?: string },
): ValidationResult {
  if (typeof rawInput !== 'string') {
    return { valid: false, normalized: '', error: 'Input target must be a text string.' };
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Please enter a value to check.' };
  }

  if (trimmed.length > 2048) {
    return { valid: false, normalized: '', error: 'Input exceeds maximum length of 2048 characters.' };
  }

  switch (type) {
    case 'url':
      return validateUrl(trimmed);
    case 'domain':
      return validateDomain(trimmed);
    case 'email':
      return validateEmail(trimmed);
    case 'phone':
      return validatePhone(trimmed);
    case 'ip':
      return validateIp(trimmed);
    case 'crypto':
      return validateCrypto(trimmed, options?.chain);
  }
}
