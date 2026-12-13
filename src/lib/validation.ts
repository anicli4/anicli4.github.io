import type { CheckType } from '../types/trackx.ts';

export function validateClientInput(type: CheckType, raw: string): string | null {
  const value = raw.trim();
  if (!value) {
    return 'Enter a value before running a check.';
  }
  if (value.length > 2048) {
    return 'Input exceeds 2048 characters.';
  }

  switch (type) {
    case 'url': {
      const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
      try {
        const parsed = new URL(candidate);
        if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname.includes('.')) {
          return 'Enter a valid http:// or https:// URL.';
        }
        return null;
      } catch {
        return 'Enter a valid URL (for example, https://instagram.com).';
      }
    }
    case 'domain': {
      const cleaned = value
        .toLowerCase()
        .replace(/^https?:\/\//i, '')
        .split('/')[0]
        ?.split('?')[0]
        ?.replace(/:\d+$/, '')
        ?.replace(/\.$/, '') ?? '';
      const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
      return domainRegex.test(cleaned) ? null : 'Enter a valid domain name (for example, instagram.com).';
    }
    case 'email': {
      const emailRegex = /^[^\s@<>()[\]\\,;:\s"]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
      return emailRegex.test(value) ? null : 'Enter a valid email address (for example, support@domain.com).';
    }
    case 'phone': {
      const digits = value.replace(/\D/g, '');
      return digits.length >= 7 && digits.length <= 15
        ? null
        : 'Enter a valid phone number (7 to 15 digits, e.g. +14155552671).';
    }
    case 'ip': {
      const cleanedIp = value.replace(/^\[|\]$/g, '');
      const ipv4 = /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
      if (ipv4.test(cleanedIp)) {
        return null;
      }
      if (cleanedIp.includes(':')) {
        try {
          new URL(`http://[${cleanedIp}]`);
          return null;
        } catch {
          return 'Enter a valid IPv4 or IPv6 address (for example, 8.8.8.8).';
        }
      }
      return 'Enter a valid IPv4 or IPv6 address (for example, 8.8.8.8).';
    }
    case 'crypto': {
      const evm = /^0x[a-fA-F0-9]{40}$/;
      const btcLegacy = /^(1|3)[a-km-zA-HJ-NP-Z1-9]{25,34}$/;
      const btcBech32 = /^bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{25,62}$/i;
      const tron = /^T[a-km-zA-HJ-NP-Z1-9]{33}$/;
      const solana = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
      if (evm.test(value) || btcLegacy.test(value) || btcBech32.test(value) || tron.test(value) || solana.test(value)) {
        return null;
      }
      return 'Enter a valid BTC, ETH/EVM, Solana, or Tron wallet address.';
    }
  }
}

export function detectCheckTypeFromInput(raw: string): CheckType | null {
  const value = raw.trim();
  if (!value) return null;

  if (/^https?:\/\//i.test(value) || (value.includes('/') && value.includes('.'))) {
    return 'url';
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return 'email';
  }
  if (/^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(value) || (value.includes(':') && /^[0-9a-fA-F:]+$/.test(value))) {
    return 'ip';
  }
  if (
    /^0x[a-fA-F0-9]{40}$/.test(value) ||
    /^bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{25,62}$/i.test(value) ||
    /^(1|3)[a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(value) ||
    /^T[a-km-zA-HJ-NP-Z1-9]{33}$/.test(value)
  ) {
    return 'crypto';
  }
  if (/^\+?[\d\s().-]{7,20}$/.test(value) && value.replace(/\D/g, '').length >= 7) {
    return 'phone';
  }
  if (/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(value)) {
    return 'domain';
  }

  return null;
}
