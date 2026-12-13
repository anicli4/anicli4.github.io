import type { CheckType } from '../types/trackx.ts';

export interface VectorDefinition {
  type: CheckType;
  label: string;
  shortLabel: string;
  reportFilePrefix: string;
  description: string;
  placeholder: string;
  inputHint: string;
}

export const VECTOR_DEFINITIONS: Record<CheckType, VectorDefinition> = {
  url: {
    type: 'url',
    label: 'Link / URL',
    shortLabel: 'Link',
    reportFilePrefix: 'link',
    description: 'Inspect links, redirects, and phishing patterns.',
    placeholder: 'https://instagram.com',
    inputHint: 'Enter a full http:// or https:// URL',
  },
  domain: {
    type: 'domain',
    label: 'Domain',
    shortLabel: 'Domain',
    reportFilePrefix: 'domain',
    description: 'Check domain reputation, lookalikes, and DNS health.',
    placeholder: 'instagram.com',
    inputHint: 'Enter a root host or subdomain without a path',
  },
  email: {
    type: 'email',
    label: 'Email Address',
    shortLabel: 'Email',
    reportFilePrefix: 'email',
    description: 'Screen sender domains, disposable inboxes, and fraud reports.',
    placeholder: 'security@instagram.com',
    inputHint: 'Enter a full email address',
  },
  phone: {
    type: 'phone',
    label: 'Phone Number',
    shortLabel: 'Phone',
    reportFilePrefix: 'phone',
    description: 'Check carrier type, VoIP pools, and scam reports.',
    placeholder: '+14155552671',
    inputHint: 'Include country code (e.g. +14155552671)',
  },
  ip: {
    type: 'ip',
    label: 'IP Address',
    shortLabel: 'IP',
    reportFilePrefix: 'ip',
    description: 'Inspect ASN ownership, proxies, and abuse feeds.',
    placeholder: '8.8.8.8',
    inputHint: 'Enter an IPv4 or IPv6 address',
  },
  crypto: {
    type: 'crypto',
    label: 'Crypto Wallet',
    shortLabel: 'Crypto',
    reportFilePrefix: 'crypto',
    description: 'Screen BTC, ETH/EVM, Solana, and Tron wallet addresses.',
    placeholder: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
    inputHint: 'Enter a Bitcoin, EVM (0x...), Solana, or Tron address',
  },
};

export const VECTOR_ORDER: CheckType[] = ['url', 'domain', 'email', 'phone', 'ip', 'crypto'];
