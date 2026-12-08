'use client'

import React from 'react';
import { CheckCircle2, AlertCircle, Cog, Sparkles } from 'lucide-react';
import { StatusState } from '../hooks/useSystemOneSocket';

interface StatusPillProps {
  status: StatusState | null;
}

export const StatusPill: React.FC<StatusPillProps> = ({ status }) => {
  if (!status || !status.message) return null;

  const isRouting = status.stage === 'routing';
  const isExecuting = status.stage === 'executing';
  const isCompleted = status.stage === 'completed';
  const isError = status.stage === 'error';

  return (
    <div className="flex items-center justify-center pointer-events-none select-none">
      <div
        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium shadow-lg backdrop-blur-md transition-all duration-300 animate-fade-in-up border ${isRouting
          ? 'bg-purple-950/80 border-purple-500/40 text-purple-200 ring-1 ring-purple-500/30'
          : isExecuting
            ? 'bg-amber-950/80 border-amber-500/40 text-amber-200 ring-1 ring-amber-500/30'
            : isCompleted
              ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-200 ring-1 ring-emerald-500/30'
              : 'bg-rose-950/80 border-rose-500/40 text-rose-200 ring-1 ring-rose-500/30'
          }`}
      >
        {isRouting && (
          <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
        )}
        {isExecuting && (
          <Cog className="w-3.5 h-3.5 text-amber-400 animate-spin" />
        )}
        {isCompleted && (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
        )}
        {isError && (
          <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
        )}

        <span className="tracking-wide">{status.message}</span>

        {status.latencyMs !== undefined && (
          <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/10 text-[10px] font-mono text-white/70">
            {status.latencyMs}ms
          </span>
        )}
      </div>
    </div>
  );
};

