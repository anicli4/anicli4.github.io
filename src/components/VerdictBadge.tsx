import { AlertTriangle, HelpCircle, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { Verdict } from '../types/trackx.ts';

interface VerdictBadgeProps {
  verdict: Verdict;
  score?: number | null;
  size?: 'sm' | 'lg';
}

const VERDICT_CONFIG: Record<
  Verdict,
  {
    textClass: string;
    surfaceClass: string;
    icon: typeof ShieldCheck;
  }
> = {
  Safe: {
    textClass: 'text-emerald-400',
    surfaceClass: 'border-emerald-500/25 bg-emerald-500/10',
    icon: ShieldCheck,
  },
  Suspicious: {
    textClass: 'text-amber-400',
    surfaceClass: 'border-amber-500/25 bg-amber-500/10',
    icon: AlertTriangle,
  },
  Malicious: {
    textClass: 'text-red-400',
    surfaceClass: 'border-red-500/25 bg-red-500/10',
    icon: ShieldAlert,
  },
  Unknown: {
    textClass: 'text-neutral-400',
    surfaceClass: 'border-neutral-700 bg-neutral-800/60',
    icon: HelpCircle,
  },
};

export function VerdictBadge({ verdict, score, size = 'sm' }: VerdictBadgeProps) {
  const config = VERDICT_CONFIG[verdict];
  const Icon = config.icon;

  if (size === 'lg') {
    return (
      <div
        className={`inline-flex items-center gap-2.5 rounded-full border px-4 py-2 ${config.surfaceClass}`}
      >
        <Icon className={`h-5 w-5 shrink-0 ${config.textClass}`} aria-hidden="true" />
        <span className={`text-sm font-semibold tracking-tight ${config.textClass}`}>
          {verdict}
        </span>
        {typeof score === 'number' && (
          <>
            <span className="text-neutral-600" aria-hidden="true">
              ·
            </span>
            <span className="text-sm font-medium text-neutral-100 tabular-nums">
              {score}/100
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${config.textClass}`}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">{verdict}</span>
      {typeof score === 'number' && (
        <span className="text-xs text-neutral-400 tabular-nums">({score})</span>
      )}
    </span>
  );
}
