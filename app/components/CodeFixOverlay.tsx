'use client'

import React from 'react';
import { Zap, AlertTriangle } from 'lucide-react';
import { CodeDiagnostic } from '../hooks/useSystemOneSocket';

interface CodeFixOverlayProps {
  diagnostic: CodeDiagnostic | null;
  coords: { x: number; y: number; width?: number; height?: number };
  zoom?: number;
  scrollX?: number;
  scrollY?: number;
  onFixCode: () => void;
  isFixing?: boolean;
}

export const CodeFixOverlay: React.FC<CodeFixOverlayProps> = ({
  diagnostic,
  coords,
  zoom = 1,
  scrollX = 0,
  scrollY = 0,
  onFixCode,
  isFixing = false,
}) => {
  if (!diagnostic || !diagnostic.has_defect) return null;

  const screenX = (coords.x + scrollX) * zoom;
  const screenY = (coords.y + scrollY) * zoom;
  const cardWidth = (coords.width || 340) * zoom;

  return (
    <div
      className="fixed z-40 transition-all duration-300 pointer-events-auto"
      style={{
        left: `${screenX}px`,
        top: `${screenY - 48}px`,
        width: `${Math.max(cardWidth, 320)}px`,
      }}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950/95 border border-amber-500/60 shadow-[0_8px_30px_rgba(245,158,11,0.25)] backdrop-blur-md animate-fade-in-up">
        <div className="flex items-center gap-1.5 overflow-hidden">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-pulse" />
          <span className="text-amber-300 font-mono text-[11px] font-semibold truncate">
            {diagnostic.tag}
          </span>
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onFixCode();
          }}
          disabled={isFixing}
          className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-500 active:scale-95 text-slate-950 font-sans font-bold text-xs shadow-md transition-all duration-200 cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <Zap className="w-3.5 h-3.5 fill-slate-950" />
          <span>{isFixing ? 'Repairing...' : '⚡ Fix Code'}</span>
        </button>
      </div>

      {diagnostic.message && (
        <div className="mt-1 px-2.5 py-1 rounded-lg bg-amber-950/80 border border-amber-800/40 text-[10px] text-amber-200 font-mono shadow-sm">
          {diagnostic.message}
        </div>
      )}
    </div>
  );
};

