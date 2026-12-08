'use client'

import React, { useState, useEffect } from 'react';
import { X, Calendar, Mail, Link as LinkIcon, Clock, Send } from 'lucide-react';

interface CalendarEventModalProps {
  isOpen: boolean;
  suggestedTitle?: string;
  oauthConnected?: boolean;
  onOpenMCP?: () => void;
  onClose: () => void;
  onSubmit: (payload: {
    user_email: string;
    title: string;
    delay_seconds: number;
    start_time?: string;
    meet_url: string;
    openInGoogleCalendarApp?: boolean;
  }) => void;
}

export const CalendarEventModal: React.FC<CalendarEventModalProps> = ({
  isOpen,
  suggestedTitle = 'Team Sync',
  oauthConnected = false,
  onOpenMCP,
  onClose,
  onSubmit,
}) => {
  const [userEmail, setUserEmail] = useState('');
  const [title, setTitle] = useState(suggestedTitle);
  const [timingMode, setTimingMode] = useState<'65s' | '2m' | 'custom'>('65s');
  const [customTime, setCustomTime] = useState('');
  const [meetUrl, setMeetUrl] = useState('https://meet.google.com/abc-defg-hij');
  const [openInGoogleCalendarApp, setOpenInGoogleCalendarApp] = useState(!oauthConnected);

  useEffect(() => {
    if (suggestedTitle) {
      setTitle(suggestedTitle);
    }
  }, [suggestedTitle]);

  useEffect(() => {
    setOpenInGoogleCalendarApp(!oauthConnected);
  }, [oauthConnected, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail.trim()) return;

    let delaySeconds = 65;
    let startTimeIso: string | undefined;

    if (timingMode === '2m') {
      delaySeconds = 120;
    } else if (timingMode === 'custom' && customTime) {
      const [hh, mm] = customTime.split(':').map(Number);
      const target = new Date();
      target.setHours(hh, mm, 0, 0);
      if (target.getTime() <= Date.now()) {
        target.setDate(target.getDate() + 1);
      }
      startTimeIso = target.toISOString();
      delaySeconds = Math.max(5, Math.floor((target.getTime() - Date.now()) / 1000));
    }

    onSubmit({
      user_email: userEmail.trim(),
      title: title.trim() || 'Team Sync',
      delay_seconds: delaySeconds,
      start_time: startTimeIso,
      meet_url: meetUrl.trim() || 'https://meet.google.com/abc-defg-hij',
      openInGoogleCalendarApp,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md rounded-3xl bg-slate-950 border border-cyan-500/40 p-6 shadow-2xl text-white">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-cyan-600/20 text-cyan-400 border border-cyan-500/40">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold">Attach Event via Google Calendar MCP</h2>
            <p className="text-[11px] text-slate-400">
              Enter your Gmail ID so the MCP server can schedule & monitor T-60s alerts
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="flex items-center gap-1.5 text-slate-300 font-semibold mb-1">
              <Mail className="w-3.5 h-3.5 text-cyan-400" />
              <span>Target Gmail ID</span>
            </label>
            <input
              type="email"
              required
              autoFocus
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              placeholder="e.g. yourname@gmail.com"
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-cyan-500 text-white placeholder:text-slate-500 focus:outline-none font-mono"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Event Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sprint Review / Client Call"
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-cyan-500 text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-slate-300 font-semibold mb-1">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span>When should it start?</span>
            </label>
            <div className="grid grid-cols-3 gap-1.5 mb-2">
              <button
                type="button"
                onClick={() => setTimingMode('65s')}
                className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                  timingMode === '65s'
                    ? 'bg-cyan-600/30 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                In 65s (Demo)
              </button>
              <button
                type="button"
                onClick={() => setTimingMode('2m')}
                className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                  timingMode === '2m'
                    ? 'bg-cyan-600/30 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                In 2 mins
              </button>
              <button
                type="button"
                onClick={() => setTimingMode('custom')}
                className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                  timingMode === 'custom'
                    ? 'bg-cyan-600/30 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                Custom Time
              </button>
            </div>
            {timingMode === 'custom' && (
              <div className="relative flex items-center">
                <input
                  type="time"
                  required
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  style={{ colorScheme: 'dark' }}
                  className="w-full pl-3 pr-9 py-2 rounded-xl bg-slate-900 border border-cyan-500/40 focus:border-cyan-400 text-white focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:w-7 [&::-webkit-calendar-picker-indicator]:h-7 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-2"
                />
                <Clock className="w-4 h-4 text-cyan-400 pointer-events-none absolute right-3" />
              </div>
            )}
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-slate-300 font-semibold mb-1">
              <LinkIcon className="w-3.5 h-3.5 text-cyan-400" />
              <span>Meeting / Link URL to Open</span>
            </label>
            <input
              type="url"
              required
              value={meetUrl}
              onChange={(e) => setMeetUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-cyan-500 text-white font-mono text-[11px] focus:outline-none"
            />
          </div>

          <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              {oauthConnected ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-700/60 text-[10px] text-emerald-300 font-mono">
                  ● OAuth Linked — Direct App Sync Active
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-700/60 text-[10px] text-amber-300 font-mono">
                  ● OAuth Not Linked — App Template Sync
                </span>
              )}
              {onOpenMCP && (
                <button
                  type="button"
                  onClick={onOpenMCP}
                  className="text-[10px] text-cyan-400 hover:text-cyan-300 underline cursor-pointer shrink-0"
                >
                  {oauthConnected ? 'Manage MCP' : 'Add OAuth Token'}
                </button>
              )}
            </div>

            <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={openInGoogleCalendarApp}
                onChange={(e) => setOpenInGoogleCalendarApp(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-cyan-500 focus:ring-cyan-500"
              />
              <span>Open Google Calendar App to confirm event (when OAuth not linked)</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 font-semibold text-white shadow-lg shadow-cyan-600/25 transition-all cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Attach via MCP</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
