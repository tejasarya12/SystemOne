'use client'

import React from 'react';
import { CheckCircle2, AlertCircle, Cog, Sparkles } from 'lucide-react';
import { StatusState } from '../hooks/useSystemOneSocket';

interface StatusPillProps {
  status: StatusState | null;
}

export const StatusPill: React.FC<StatusPillProps> = ({ status }) => {
  if (!status || !status.message) return null;

  const isRed = status.pillColor === 'red' || status.stage === 'error';
  const isRouting = !isRed && status.stage === 'routing';
  const isExecuting = !isRed && status.stage === 'executing';
  const isCompleted = !isRed && status.stage === 'completed';

  return (
    <div className="flex items-center justify-center pointer-events-none select-none">
      <div
        className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold tracking-[-0.01em] transition-all duration-300 animate-fade-in-up ${
          isRed
            ? 'bg-gradient-to-r from-[#FF2E4C] via-[#F43F5E] to-[#E11D48] text-white border border-rose-300/60 shadow-[0_14px_30px_-6px_rgba(239,68,68,0.55)] ring-2 ring-rose-400/45'
            : `squircle-pill ${
                isRouting
                  ? 'text-[#0145F2] ring-2 ring-[#0145F2]/25'
                  : isExecuting
                    ? 'text-[#0145F2] ring-2 ring-[#2B6BFF]/35'
                    : isCompleted
                      ? 'text-[#047857]'
                      : 'text-[#BE123C] ring-2 ring-rose-400/30'
              }`
        }`}
      >
        {isRouting && (
          <Sparkles className="w-3.5 h-3.5 text-[#0145F2] animate-pulse" />
        )}
        {isExecuting && (
          <Cog className="w-3.5 h-3.5 text-[#0145F2] animate-spin" />
        )}
        {isCompleted && (
          <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
        )}
        {isRed && (
          <AlertCircle className="w-3.5 h-3.5 text-white shrink-0" />
        )}

        <span className={isRed ? 'text-white font-bold drop-shadow-sm' : 'text-[#111827]'}>
          {status.message}
        </span>

        {status.latencyMs !== undefined && !isRed && (
          <span className="ml-1 px-2 py-0.5 rounded-full bg-[#F1F2F6] text-[10px] font-mono text-[#6B7280]">
            {status.latencyMs}ms
          </span>
        )}
      </div>
    </div>
  );
};

