import { AlertCircle, Coins, Globe, Link2, Mail, Network, Phone, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { detectCheckTypeFromInput, validateClientInput } from '../lib/validation.ts';
import { VECTOR_DEFINITIONS, VECTOR_ORDER } from '../lib/vectors.ts';
import type { CheckType } from '../types/trackx.ts';

interface SearchViewProps {
  selectedType: CheckType;
  onSelectType: (type: CheckType) => void;
  isScanning: boolean;
  scanError: string | null;
  onSubmitCheck: (type: CheckType, target: string, chain?: string) => Promise<void>;
}

const VECTOR_ICONS: Record<CheckType, typeof Link2> = {
  url: Link2,
  domain: Globe,
  email: Mail,
  phone: Phone,
  ip: Network,
  crypto: Coins,
};

export function SearchView({
  selectedType,
  onSelectType,
  isScanning,
  scanError,
  onSubmitCheck,
}: SearchViewProps) {
  const [target, setTarget] = useState('');
  const [cryptoChain, setCryptoChain] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const definition = VECTOR_DEFINITIONS[selectedType];
  const detectedType = detectCheckTypeFromInput(target);
  const showAutoSwitch =
    detectedType !== null && detectedType !== selectedType && target.trim().length > 3;

  useEffect(() => {
    setValidationError(null);
  }, [selectedType]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const error = validateClientInput(selectedType, target);
    if (error) {
      setValidationError(error);
      return;
    }
    setValidationError(null);
    await onSubmitCheck(
      selectedType,
      target.trim(),
      selectedType === 'crypto' && cryptoChain ? cryptoChain : undefined,
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Search &amp; Verify
        </h1>
        <p className="mt-1.5 text-sm text-neutral-400">
          Select an indicator type and enter a target to generate a report.
        </p>
      </div>

      {/* 6-way rounded segmented vector selector */}
      <div
        role="tablist"
        aria-label="Indicator vector"
        className="grid grid-cols-2 gap-1.5 rounded-3xl border border-neutral-800/90 bg-[#0D0D0F] p-1.5 sm:grid-cols-3 lg:grid-cols-6"
      >
        {VECTOR_ORDER.map((type) => {
          const def = VECTOR_DEFINITIONS[type];
          const Icon = VECTOR_ICONS[type];
          const active = selectedType === type;

          return (
            <button
              key={type}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => onSelectType(type)}
              className={`flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                active
                  ? 'bg-white text-black'
                  : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{def.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Clean single-input card */}
      <div className="rounded-3xl border border-neutral-800/90 bg-[#111113] p-6 sm:p-8">
        <div>
          <h2 className="text-lg font-semibold text-white">{definition.label}</h2>
          <p className="mt-1 text-xs text-neutral-400">{definition.inputHint}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="trackx-target-input" className="sr-only">
              {definition.label} input
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              {selectedType === 'crypto' && (
                <select
                  aria-label="Wallet blockchain"
                  value={cryptoChain}
                  onChange={(e) => setCryptoChain(e.target.value)}
                  disabled={isScanning}
                  className="rounded-full border border-neutral-800 bg-[#050505] px-4 py-3 text-sm text-neutral-200 focus:border-neutral-500 focus:outline-none focus:ring-2 focus:ring-white/15 disabled:opacity-60 sm:w-40 shrink-0"
                >
                  <option value="">Auto chain</option>
                  <option value="eth">eth</option>
                  <option value="bsc">bsc</option>
                  <option value="btc">btc</option>
                  <option value="sol">sol</option>
                  <option value="trx">trx</option>
                  <option value="polygon">polygon</option>
                  <option value="arb">arb</option>
                  <option value="base">base</option>
                </select>
              )}

              <input
                id="trackx-target-input"
                type="text"
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder={definition.placeholder}
                disabled={isScanning}
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-full border border-neutral-800 bg-[#050505] px-5 py-3 text-sm text-white placeholder:text-neutral-600 focus:border-neutral-500 focus:outline-none focus:ring-2 focus:ring-white/15 disabled:opacity-60"
              />

              <button
                type="submit"
                disabled={isScanning}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-black transition-colors duration-150 hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isScanning ? 'Checking...' : 'Check'}</span>
              </button>
            </div>

            {showAutoSwitch && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-neutral-800 bg-[#18181B] px-4 py-2.5 text-xs text-neutral-300">
                <span>
                  Detected as{' '}
                  <strong className="font-semibold text-white">
                    {VECTOR_DEFINITIONS[detectedType].label}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => onSelectType(detectedType)}
                  className="font-medium text-white underline underline-offset-4 hover:text-neutral-300 whitespace-nowrap"
                >
                  Switch to {VECTOR_DEFINITIONS[detectedType].shortLabel}
                </button>
              </div>
            )}

            {validationError && (
              <p className="mt-3 flex items-center gap-2 text-xs text-red-400" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{validationError}</span>
              </p>
            )}

            {scanError && !validationError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                <span>{scanError}</span>
              </div>
            )}
          </div>
        </form>

        {isScanning && (
          <div
            aria-live="polite"
            className="mt-6 space-y-3 border-t border-neutral-800/80 pt-5 animate-pulse"
          >
            <div className="h-5 w-40 rounded-full bg-neutral-800" />
            <div className="h-4 w-full rounded-full bg-neutral-800/80" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="h-16 rounded-2xl bg-neutral-900" />
              <div className="h-16 rounded-2xl bg-neutral-900" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
