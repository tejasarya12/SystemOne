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
    <div className="fixed top-20 right-4 z-[110] w-96 rounded-[28px] squircle-card p-5 text-[#111827] animate-fade-in-up">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-[14px] mesh-gradient-tile text-white">
            <Calendar className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <h4 className="font-bold text-[10px] uppercase tracking-[0.06em] text-[#0145F2]">Upcoming Event • T-60s Notify</h4>
            <p className="text-[13.5px] text-[#111827] font-bold tracking-[-0.02em] truncate max-w-[220px]">
              {event.title}
            </p>
          </div>
        </div>
        <button
          onClick={onDismiss}
          className="p-1 rounded-full bg-[#F2F3F6] text-[#6B7280] hover:text-[#111827] cursor-pointer"
          title="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="mt-3 text-xs text-[#6B7280] leading-relaxed">
        Event <span className="font-bold text-[#111827]">{event.title}</span> starts in{' '}
        <span className="text-[#0145F2] font-bold">~{promptData.seconds_remaining}s</span>.
        The link will open automatically 30s before start.
      </p>

      <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-[#F3F4F6] text-[10.5px] text-[#0145F2] font-mono truncate">
        {event.meet_url || 'https://meet.google.com/abc-defg-hij'}
      </div>

      {/* 30-second countdown to T-30s Auto-Open */}
      <div className="mt-3.5">
        <div className="flex items-center justify-between text-[10.5px] text-[#6B7280] font-medium mb-1.5">
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#0145F2]" />
            Auto-opening link at T-30s in:
          </span>
          <span className="text-[#111827] font-bold font-mono">{countdown}s</span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#EAECEF] overflow-hidden">
          <div
            className="h-full mesh-gradient-cta transition-all duration-1000 linear"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 mt-4">
        <button
          onClick={onDismiss}
          className="px-4 py-1.5 rounded-full text-xs font-semibold text-[#6B7280] hover:text-[#111827] hover:bg-[#F2F3F6] transition-colors cursor-pointer"
        >
          Dismiss
        </button>
        <button
          onClick={() => {
            autoOpenedRef.current = true;
            onConfirmOpen(event);
          }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-full mesh-gradient-cta hover:opacity-95 text-xs font-bold text-white transition-all cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Open Link Now</span>
        </button>
      </div>
    </div>
  );
};
