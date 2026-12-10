'use client'

import React from 'react';
import { Sparkles } from 'lucide-react';
import { AgentCursorState } from '../hooks/useSystemOneSocket';

interface AgentCursorProps {
  cursor: AgentCursorState;
  zoom?: number;
  scrollX?: number;
  scrollY?: number;
}

export const AgentCursor: React.FC<AgentCursorProps> = ({
  cursor,
  zoom = 1,
  scrollX = 0,
  scrollY = 0,
}) => {
  if (!cursor.visible) return null;

  const screenX = (cursor.x + scrollX) * zoom;
  const screenY = (cursor.y + scrollY) * zoom;

  return (
    <div
      className="pointer-events-none fixed z-50 transition-all duration-700 ease-out"
      style={{
        left: `${screenX}px`,
        top: `${screenY}px`,
        transform: 'translate(-4px, -4px)',
      }}
    >
      <div className="absolute -inset-4 rounded-full bg-[#60A5FA]/30 animate-ping" />
      <div className="absolute -inset-2 rounded-full bg-[#0145F2]/25 animate-pulse" />

      <svg
        className="w-7 h-7 text-[#0145F2] drop-shadow-[0_4px_12px_rgba(1,69,242,0.48)]"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M5.5 3.21V20.8c0 .45.54.67.85.35l4.86-4.86a.5.5 0 0 1 .35-.15h6.87a.5.5 0 0 0 .35-.85L6.35 2.85a.5.5 0 0 0-.85.36z" />
      </svg>

      <div className="absolute left-6 top-3 flex items-center gap-1.5 px-3 py-1 rounded-full squircle-pill text-[#111827] text-[11px] font-semibold whitespace-nowrap">
        <Sparkles className="w-3 h-3 text-[#FF8B94] animate-spin" style={{ animationDuration: '4s' }} />
        <span className="font-bold text-[#111827] tracking-tight">CEO Agent</span>
        {cursor.label && cursor.label !== '✦ CEO Agent' && (
          <span className="text-[#6B7280] border-l border-black/10 pl-1.5 font-medium">
            {cursor.label.replace(/^✦ CEO Agent:?\s*/, '')}
          </span>
        )}
      </div>
    </div>
  );
};

