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
  onSubmit: (prompt: string, selectedElements: any[]) => void;
  status: StatusState | null;
  queueState?: CommandQueueState;
  onCancelQueuedTask?: (taskId: string) => void;
  selectedElements: any[];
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
    onSubmit(prompt, selectedElements);
    setPrompt('');
  };

  const executeSlash = (cmd: string) => {
    setPrompt(cmd);
    onSubmit(cmd, selectedElements);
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
        <div className="w-full rounded-xl bg-slate-950/90 border border-slate-700/70 px-3 py-2 shadow-lg backdrop-blur-xl text-[11px] flex flex-col gap-1.5 animate-fade-in-up">
          {queueState?.active && (
            <div className="flex items-center justify-between gap-2 text-amber-200">
              <div className="flex items-center gap-1.5 min-w-0">
                <Loader2 className="w-3 h-3 text-amber-400 animate-spin shrink-0" />
                <span className="font-mono text-[10px] uppercase text-amber-400 shrink-0">Running:</span>
                <span className="truncate font-medium text-white">{queueState.active.prompt}</span>
              </div>
              {queueState.queued.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-700/60 text-[10px] font-mono text-purple-200 shrink-0">
                  +{queueState.queued.length} in queue
                </span>
              )}
            </div>
          )}

          {queueState?.queued && queueState.queued.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-slate-800/80 pt-1.5 max-h-24 overflow-y-auto">
              {queueState.queued.map((item, idx) => (
                <div
                  key={item.task_id}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-800 text-slate-200"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Clock className="w-3 h-3 text-cyan-400 shrink-0" />
                    <span className="font-mono text-[10px] text-cyan-300 shrink-0">
                      Queue #{idx + 1}:
                    </span>
                    <span className="truncate">{item.prompt}</span>
                  </div>
                  {onCancelQueuedTask && (
                    <button
                      type="button"
                      onClick={() => onCancelQueuedTask(item.task_id)}
                      className="text-slate-400 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                      title="Remove from queue"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Glassmorphic Miro Sidekick Dock */}
      <div className="w-full rounded-2xl bg-slate-950/90 border border-slate-700/70 p-2 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl transition-all duration-300 focus-within:border-purple-500/80 focus-within:ring-2 focus-within:ring-purple-500/20">

        {/* Context Attachment Chip */}
        {hasSelection && (
          <div className="flex items-center justify-between px-3 py-1 mb-1.5 rounded-lg bg-purple-950/60 border border-purple-800/50 text-[11px] text-purple-200">
            <div className="flex items-center gap-1.5 font-medium truncate">
              <Paperclip className="w-3 h-3 text-purple-400" />
              <span>Context Attached:</span>
              <span className="text-white font-mono">{selectionSummary}</span>
            </div>
            <span className="text-[10px] text-purple-400 font-mono">System-1 Spatial Binding</span>
          </div>
        )}

        {/* Command Input Form */}
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-500 text-white shadow-md shrink-0">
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
            className="flex-1 bg-transparent border-none text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none px-1 font-sans"
          />

          <button
            type="submit"
            disabled={!prompt.trim()}
            className="flex items-center justify-center w-8 h-8 rounded-xl bg-purple-600 hover:bg-purple-500 active:scale-95 disabled:opacity-40 disabled:hover:bg-purple-600 text-white transition-all duration-150 shrink-0 cursor-pointer"
          >
            <SendHorizontal className="w-4 h-4" />
          </button>
        </form>

        {/* Deterministic Quick Command Pills */}
        <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-slate-800/80 overflow-x-auto no-scrollbar text-[11px] text-slate-300">
          <span className="text-slate-500 text-[10px] uppercase font-mono tracking-wider shrink-0 mr-0.5">
            Quick:
          </span>

          <button
            type="button"
            onClick={() => executeSlash('/draw sequence diagram of websocket handshake')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-purple-950/80 hover:text-purple-200 border border-slate-800 hover:border-purple-600/50 transition-colors shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-purple-400" />
            <span>/draw Handshake</span>
          </button>

          <button
            type="button"
            onClick={() => executeSlash('/stage meet')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-cyan-950/80 hover:text-cyan-200 border border-slate-800 hover:border-cyan-600/50 transition-colors shrink-0 cursor-pointer"
          >
            <Calendar className="w-3 h-3 text-cyan-400" />
            <span>/stage Sprint Review</span>
          </button>

          <button
            type="button"
            onClick={() => executeSlash('/fix c code')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-amber-950/80 hover:text-amber-200 border border-slate-800 hover:border-amber-600/50 transition-colors shrink-0 cursor-pointer"
          >
            <Zap className="w-3 h-3 text-amber-400" />
            <span>/fix C Code</span>
          </button>

          <button
            type="button"
            onClick={() => executeSlash('/sentinel test lock contention')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-rose-950/80 hover:text-rose-200 border border-slate-800 hover:border-rose-600/50 transition-colors shrink-0 cursor-pointer"
          >
            <ShieldAlert className="w-3 h-3 text-rose-400" />
            <span>/sentinel Deadlock</span>
          </button>

          <button
            type="button"
            onClick={() => executeSlash('/rollback')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-emerald-950/80 hover:text-emerald-200 border border-slate-800 hover:border-emerald-600/50 transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-emerald-400" />
            <span>/rollback</span>
          </button>

          {onOpenCreateAgent && (
            <button
              type="button"
              onClick={onOpenCreateAgent}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-950/80 hover:bg-purple-900 text-purple-200 border border-purple-700/60 transition-colors shrink-0 cursor-pointer"
            >
              <span>+ Add Agent</span>
            </button>
          )}

          {onOpenMCP && (
            <button
              type="button"
              onClick={onOpenMCP}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-700 transition-colors shrink-0 cursor-pointer"
            >
              <span>🔌 MCP & Skills</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

