'use client'

import React, { useEffect, useState, useRef } from 'react';
import { Calendar, ExternalLink, X, Clock } from 'lucide-react';
import { TimelineEvent } from '../hooks/useSystemOneSocket';

interface MeetingLaunchPromptProps {
  promptData: {
    event: TimelineEvent;
    seconds_remaining: number;
    auto_open_in_seconds?: number;
  } | null;
  onConfirmOpen: (event: TimelineEvent) => void;
  onDismiss: () => void;
}

export const MeetingLaunchPrompt: React.FC<MeetingLaunchPromptProps> = ({
  promptData,
  onConfirmOpen,
  onDismiss,
}) => {
  const initialAutoOpen = promptData
    ? Math.max(0, promptData.auto_open_in_seconds ?? Math.max(0, (promptData.seconds_remaining || 60) - 30))
    : 30;
  const [countdown, setCountdown] = useState(30);
  const autoOpenedRef = useRef(false);

  useEffect(() => {
    if (!promptData) return;
    autoOpenedRef.current = false;
    const waitSeconds = Math.max(
      0,
      promptData.auto_open_in_seconds ?? Math.max(0, (promptData.seconds_remaining || 60) - 30)
    );
    setCountdown(waitSeconds);

    if (waitSeconds === 0) {
      autoOpenedRef.current = true;
      onConfirmOpen(promptData.event);
      return;
    }

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!autoOpenedRef.current) {
            autoOpenedRef.current = true;
            onConfirmOpen(promptData.event);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [promptData, onConfirmOpen]);

  if (!promptData) return null;

  const { event } = promptData;
  const totalWindow = Math.max(1, initialAutoOpen || 30);
  const pct = Math.max(0, Math.min(100, (countdown / totalWindow) * 100));

  return (
    <div className="fixed top-20 right-4 z-[110] w-96 rounded-2xl bg-slate-950/95 border border-cyan-500/70 p-4 shadow-[0_12px_40px_rgba(6,182,212,0.35)] backdrop-blur-xl text-white animate-fade-in-up">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/40">
            <Calendar className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <h4 className="font-bold text-xs text-cyan-200">Upcoming Calendar Event (T-60s Notify)</h4>
            <p className="text-[11px] text-slate-300 font-semibold truncate max-w-[230px]">
              {event.title}
            </p>
          </div>
        </div>
        <button
          onClick={onDismiss}
          className="text-slate-400 hover:text-white cursor-pointer"
          title="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="mt-2.5 text-xs text-slate-200 leading-relaxed">
        Event <span className="font-semibold text-white">{event.title}</span> starts in{' '}
        <span className="text-cyan-300 font-semibold">~{promptData.seconds_remaining}s</span>.
        The link will open automatically 30s before start.
      </p>

      <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] text-cyan-300 font-mono truncate">
        {event.meet_url || 'https://meet.google.com/abc-defg-hij'}
      </div>

      {/* 30-second countdown to T-30s Auto-Open */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono mb-1">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3 text-cyan-400" />
            Auto-opening link at T-30s in:
          </span>
          <span className="text-cyan-300 font-bold">{countdown}s</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-1000 linear"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 mt-3.5">
        <button
          onClick={onDismiss}
          className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-900 transition-colors cursor-pointer"
        >
          Dismiss
        </button>
        <button
          onClick={() => {
            autoOpenedRef.current = true;
            onConfirmOpen(event);
          }}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white shadow-md transition-all cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Open Link Now</span>
        </button>
      </div>
    </div>
  );
};
