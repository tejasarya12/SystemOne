'use client'

import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Calendar,
  Zap,
  ShieldAlert,
  RotateCcw,
  Paperclip,
  SendHorizontal,
  Clock,
  Loader2,
  X,
} from 'lucide-react';
import { StatusPill } from './StatusPill';
import { StatusState, CommandQueueState } from '../hooks/useSystemOneSocket';

interface CommandDockProps {
  onSubmit: (prompt: string, selectedElements: any[], activeCode?: string) => void;
  status: StatusState | null;
  queueState?: CommandQueueState;
  onCancelQueuedTask?: (taskId: string) => void;
  selectedElements: any[];
  activeCode?: string;
  onTriggerSentinel: () => void;
  onRollback: () => void;
  onStageMeeting: (eventId: string) => void;
  onFixCode: () => void;
  onOpenCreateAgent?: () => void;
  onOpenMCP?: () => void;
}

export const CommandDock: React.FC<CommandDockProps> = ({
  onSubmit,
  status,
  queueState,
  onCancelQueuedTask,
  selectedElements,
  activeCode,
  onTriggerSentinel,
  onRollback,
  onStageMeeting,
  onFixCode,
  onOpenCreateAgent,
  onOpenMCP,
}) => {
  const [prompt, setPrompt] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim()) return;
    onSubmit(prompt, selectedElements, activeCode);
    setPrompt('');
  };

  const executeSlash = (cmd: string) => {
    setPrompt(cmd);
    onSubmit(cmd, selectedElements, activeCode);
    setPrompt('');
  };

  const hasSelection = selectedElements && selectedElements.length > 0;
  const selectionSummary = hasSelection
    ? `${selectedElements.length} element${selectedElements.length > 1 ? 's' : ''} selected`
    : null;

  const hasQueueItems = Boolean(queueState?.active || (queueState?.queued && queueState.queued.length > 0));

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 max-w-2xl w-full px-4 select-none pointer-events-auto">
      {/* Real-Time Lifecycle Status Pill */}
      <StatusPill status={status} />

      {/* Live FIFO Execution Queue Strip (Active + Queued Prompts) */}
      {hasQueueItems && (
        <div className="w-full rounded-[22px] squircle-card px-3.5 py-2.5 text-[11px] flex flex-col gap-1.5 animate-fade-in-up">
          {queueState?.active && (
            <div className="flex items-center justify-between gap-2 text-[#111827]">
              <div className="flex items-center gap-1.5 min-w-0">
                <Loader2 className="w-3.5 h-3.5 text-[#0145F2] animate-spin shrink-0" />
                <span className="text-[10px] font-subheading uppercase tracking-[0.06em] text-[#0145F2] shrink-0">Running</span>
                <span className="truncate font-semibold text-[#111827]">{queueState.active.prompt}</span>
              </div>
              {queueState.queued.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#E5EEFF] text-[10px] font-subheading text-[#0145F2] shrink-0">
                  +{queueState.queued.length} in queue
                </span>
              )}
            </div>
          )}

          {queueState?.queued && queueState.queued.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-black/[0.06] pt-1.5 max-h-24 overflow-y-auto hover-scrollbar">
              {queueState.queued.map((item, idx) => (
                <div
                  key={item.task_id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-[#F4F5F8] text-[#111827]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Clock className="w-3 h-3 text-[#8E929B] shrink-0" />
                    <span className="text-[10px] font-bold text-[#6B7280] shrink-0">
                      Queue #{idx + 1}
                    </span>
                    <span className="truncate font-medium">{item.prompt}</span>
                  </div>
                  {onCancelQueuedTask && (
                    <button
                      type="button"
                      onClick={() => onCancelQueuedTask(item.task_id)}
                      className="text-[#8E929B] hover:text-rose-500 transition-colors cursor-pointer shrink-0"
                      title="Remove from queue"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Tactile Milk-White Squircle Command Dock */}
      <div className="w-full rounded-[28px] squircle-pill p-2.5 transition-all duration-300 focus-within:ring-2 focus-within:ring-[#0145F2]/30">

        {/* Context Attachment Chip */}
        {hasSelection && (
          <div className="flex items-center justify-between px-3 py-1 mb-2 rounded-xl bg-[#F4F4FF] text-[11px] text-[#4F46E5]">
            <div className="flex items-center gap-1.5 font-semibold truncate">
              <Paperclip className="w-3 h-3 text-[#0145F2]" />
              <span>Context Attached:</span>
              <span className="text-[#111827] font-mono">{selectionSummary}</span>
            </div>
            <span className="text-[10px] text-[#8E929B] font-semibold uppercase tracking-[0.05em]">Spatial Binding</span>
          </div>
        )}

        {/* Command Input Form */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="flex items-center justify-center w-9 h-9 rounded-[16px] mesh-gradient-tile text-white shrink-0">
            <Sparkles className="w-4 h-4 animate-pulse" />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              queueState?.active
                ? 'Process executing — type another prompt to add to the queue...'
                : 'Ask CEO Agent or type /draw, /stage, /fix, /sentinel, /rollback...'
            }
            className="flex-1 bg-transparent border-none text-[#111827] placeholder:text-[#8E929B] text-[13.5px] font-medium tracking-[-0.01em] focus:outline-none px-1.5 font-sans"
          />

          <button
            type="submit"
            disabled={!prompt.trim()}
            className="flex items-center justify-center w-9 h-9 rounded-[16px] mesh-gradient-cta hover:opacity-95 active:scale-95 disabled:opacity-40 text-white transition-all duration-150 shrink-0 cursor-pointer"
          >
            <SendHorizontal className="w-4 h-4" />
          </button>
        </form>

        {/* Tactile Quick Command Pills */}
        <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-black/[0.06] overflow-x-auto hover-scrollbar text-[11px] text-[#4B5563]">
          <span className="text-[#8E929B] text-[9.5px] uppercase font-bold tracking-[0.07em] shrink-0 mr-1">
            Quick
          </span>

          <button
            type="button"
            onClick={() => executeSlash('/draw sequence diagram of websocket handshake')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F4F6] hover:bg-[#EAECEF] text-[#111827] font-semibold transition-colors shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-[#0145F2]" />
            <span>/draw Handshake</span>
          </button>

          <button
            type="button"
            onClick={() => executeSlash('/stage meet')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F4F6] hover:bg-[#EAECEF] text-[#111827] font-semibold transition-colors shrink-0 cursor-pointer"
          >
            <Calendar className="w-3 h-3 text-[#0EA5E9]" />
            <span>/stage Sprint Review</span>
          </button>

          <button
            type="button"
            onClick={() => executeSlash('/fix c code')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F4F6] hover:bg-[#EAECEF] text-[#111827] font-semibold transition-colors shrink-0 cursor-pointer"
          >
            <Zap className="w-3 h-3 text-[#F59E0B]" />
            <span>/fix C Code</span>
          </button>

          <button
            type="button"
            onClick={() => executeSlash('/sentinel test lock contention')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F4F6] hover:bg-[#EAECEF] text-[#111827] font-semibold transition-colors shrink-0 cursor-pointer"
          >
            <ShieldAlert className="w-3 h-3 text-[#E11D48]" />
            <span>/sentinel Deadlock</span>
          </button>

          <button
            type="button"
            onClick={() => executeSlash('/rollback')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F4F6] hover:bg-[#EAECEF] text-[#111827] font-semibold transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-[#10B981]" />
            <span>/rollback</span>
          </button>

          {onOpenCreateAgent && (
            <button
              type="button"
              onClick={onOpenCreateAgent}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E5EEFF] hover:bg-[#D5E3FF] text-[#0145F2] font-subheading transition-colors shrink-0 cursor-pointer"
            >
              <span>+ Add Agent</span>
            </button>
          )}

          {onOpenMCP && (
            <button
              type="button"
              onClick={onOpenMCP}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3F4F6] hover:bg-[#EAECEF] text-[#111827] font-semibold transition-colors shrink-0 cursor-pointer"
            >
              <span>🔌 MCP &amp; Skills</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

