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
      <div className="absolute -inset-4 rounded-full bg-purple-500/20 animate-ping" />
      <div className="absolute -inset-2 rounded-full bg-indigo-500/30 animate-pulse" />

      <svg
        className="w-7 h-7 text-purple-400 drop-shadow-[0_2px_10px_rgba(168,85,247,0.7)]"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M5.5 3.21V20.8c0 .45.54.67.85.35l4.86-4.86a.5.5 0 0 1 .35-.15h6.87a.5.5 0 0 0 .35-.85L6.35 2.85a.5.5 0 0 0-.85.36z" />
      </svg>

      <div className="absolute left-6 top-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-purple-900/90 via-indigo-900/90 to-purple-950/90 border border-purple-400/50 text-white text-[11px] font-medium shadow-[0_4px_20px_rgba(168,85,247,0.35)] backdrop-blur-md whitespace-nowrap">
        <Sparkles className="w-3 h-3 text-purple-300 animate-spin" style={{ animationDuration: '4s' }} />
        <span className="font-semibold text-purple-200">✦ CEO Agent</span>
        {cursor.label && cursor.label !== '✦ CEO Agent' && (
          <span className="text-gray-300 border-l border-white/20 pl-1.5">
            {cursor.label.replace(/^✦ CEO Agent:?\s*/, '')}
          </span>
        )}
      </div>
    </div>
  );
};

