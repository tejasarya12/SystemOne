'use client'

import React from 'react';
import { Zap, AlertTriangle, CheckCircle2, Trash2, X } from 'lucide-react';
import { CodeDiagnostic } from '../hooks/useSystemOneSocket';

interface CodeFixOverlayProps {
  diagnostic: CodeDiagnostic | null;
  codeText: string;
  onCodeChange: (newCode: string) => void;
  onDeleteCard?: () => void;
  coords: { x: number; y: number; width?: number; height?: number };
  zoom?: number;
  scrollX?: number;
  scrollY?: number;
  onFixCode: () => void;
  onCancelFixCode?: () => void;
  isFixing?: boolean;
}

export const CodeFixOverlay: React.FC<CodeFixOverlayProps> = ({
  diagnostic,
  codeText,
  onCodeChange,
  onDeleteCard,
  coords,
  zoom = 1,
  scrollX = 0,
  scrollY = 0,
  onFixCode,
  onCancelFixCode,
  isFixing = false,
}) => {
  const screenX = (coords.x + scrollX) * zoom;
  const screenY = (coords.y + scrollY) * zoom;
  const cardWidth = Math.max((coords.width || 576) * zoom, 320);
  const cardHeight = Math.max((coords.height || 235) * zoom, 190);

  // Hide cleanly when its reference card is scrolled/panned outside the reachable canvas viewport
  const isOutOfScene =
    typeof window !== 'undefined' &&
    (screenX + cardWidth < 8 ||
      screenX > window.innerWidth - 76 ||
      screenY < 56 ||
      screenY > window.innerHeight - 96);

  if (isOutOfScene) return null;

  const hasDefect = Boolean(diagnostic?.has_defect);
  const lines = (codeText || '').split('\n');
  const errLineNum = diagnostic?.line && diagnostic.line > 0 ? diagnostic.line : 0;

  return (
    <div
      className="fixed z-40 transition-all duration-150 pointer-events-auto"
      style={{
        left: `${screenX}px`,
        top: `${screenY - 50}px`,
        width: `${cardWidth}px`,
      }}
    >
      {/* Top Diagnostic & Fix Banner */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-[20px] squircle-card animate-fade-in-up mb-2">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className={`w-6 h-6 rounded-xl flex items-center justify-center shrink-0 ${hasDefect ? 'bg-amber-100' : 'bg-emerald-100'}`}>
            {hasDefect ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            )}
          </div>
          <span className="text-[#111827] text-[11.5px] font-semibold truncate tracking-[-0.01em]">
            {diagnostic?.tag || '✏️ C Code Editor Ready'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFixCode();
            }}
            disabled={isFixing || !codeText.trim()}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[14px] mesh-gradient-cta hover:opacity-95 active:scale-95 text-white font-sans font-bold text-xs transition-all duration-200 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 fill-white" />
            <span>{isFixing ? 'Repairing...' : 'Fix Code'}</span>
          </button>

          {isFixing && onCancelFixCode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCancelFixCode();
              }}
              className="w-7 h-7 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer shrink-0"
              title="Stop Fix Code task"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive, Selectable & Editable Reference Yellow Box */}
      <div
        className={`rounded-[20px] border-2 shadow-md overflow-hidden flex flex-col ${
          hasDefect ? 'bg-[#FFFBEB] border-[#F59E0B]' : 'bg-[#F0FDF4] border-[#10B981]'
        }`}
        style={{ height: `${cardHeight}px` }}
      >
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-black/[0.06] bg-white/60 text-[10.5px]">
          <span className={`font-bold truncate ${hasDefect ? 'text-[#B45309]' : 'text-[#047857]'}`}>
            {diagnostic?.message || 'Paste, select, or edit C code freely — System-1 detects error line automatically'}
          </span>
          {onDeleteCard && (
            <button
              type="button"
              onClick={onDeleteCard}
              className="p-1 rounded-lg hover:bg-black/10 text-[#6B7280] hover:text-rose-600 transition-colors cursor-pointer shrink-0 ml-2"
              title="Remove yellow code box"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Line Numbers + System-1 Error Line Highlighter */}
          <div className="py-2.5 px-2 bg-black/[0.03] border-r border-black/[0.06] text-right font-mono text-[12px] leading-[1.45] select-none overflow-hidden text-[#9CA3AF]">
            {lines.map((_, idx) => {
              const lineNo = idx + 1;
              const isErr = errLineNum === lineNo && hasDefect;
              return (
                <div
                  key={lineNo}
                  className={isErr ? 'px-1 rounded bg-rose-500 text-white font-bold' : 'px-1'}
                >
                  {lineNo}
                </div>
              );
            })}
          </div>

          {/* Native Selectable & Editable Code Textarea */}
          <textarea
            value={codeText}
            onChange={(e) => onCodeChange(e.target.value)}
            onMouseDown={(e) => e.stopPropagation()}
            spellCheck={false}
            placeholder="Paste or type your C code here..."
            className="flex-1 w-full h-full resize-none bg-transparent p-2.5 font-mono text-[12.5px] leading-[1.45] text-[#0F172A] focus:outline-none select-text overflow-auto hover-scrollbar"
          />
        </div>
      </div>
    </div>
  );
};

