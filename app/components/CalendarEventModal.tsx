'use client'

import React, { useState, useEffect } from 'react';
import { X, Calendar, Mail, Link as LinkIcon, Clock, Send, Search, RefreshCw, Plus } from 'lucide-react';

interface CalendarEventModalProps {
  isOpen: boolean;
  suggestedTitle?: string;
  oauthConnected?: boolean;
  fetchedEventsResult?: any;
  onFetchEvents?: (gmail: string) => void;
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

const isValidGmailId = (email: string) =>
  /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email.trim());

export const CalendarEventModal: React.FC<CalendarEventModalProps> = ({
  isOpen,
  suggestedTitle = 'Team Sync',
  oauthConnected = false,
  fetchedEventsResult,
  onFetchEvents,
  onOpenMCP,
  onClose,
  onSubmit,
}) => {
  const [userEmail, setUserEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isFetchingEvents, setIsFetchingEvents] = useState(false);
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

  useEffect(() => {
    if (fetchedEventsResult?.connector === 'google-calendar-mcp' && fetchedEventsResult?.tool === 'fetch_calendar_events') {
      setIsFetchingEvents(false);
      if (fetchedEventsResult?.result?.error) {
        setEmailError(fetchedEventsResult.result.error);
      }
    }
  }, [fetchedEventsResult]);

  if (!isOpen) return null;

  const handleFetchClick = () => {
    if (!isValidGmailId(userEmail)) {
      setEmailError('Please give a valid Gmail ID (e.g. yourname@gmail.com)');
      return;
    }
    setEmailError(null);
    setIsFetchingEvents(true);
    onFetchEvents?.(userEmail.trim());
  };

  const handleCreateFromFetched = (evt: any) => {
    if (!isValidGmailId(userEmail)) {
      setEmailError('Please give a valid Gmail ID (e.g. yourname@gmail.com)');
      return;
    }
    onSubmit({
      user_email: userEmail.trim(),
      title: evt.title || 'Scheduled Meeting',
      delay_seconds: 65,
      start_time: evt.start_time,
      meet_url: evt.meet_url || 'https://meet.google.com/abc-defg-hij',
      openInGoogleCalendarApp,
    });
    onClose();
  };

  const fetchedEvents =
    fetchedEventsResult?.connector === 'google-calendar-mcp' &&
    fetchedEventsResult?.tool === 'fetch_calendar_events' &&
    Array.isArray(fetchedEventsResult?.result?.events)
      ? fetchedEventsResult.result.events
      : null;
  const fetchedMessage =
    fetchedEventsResult?.connector === 'google-calendar-mcp' &&
    fetchedEventsResult?.tool === 'fetch_calendar_events'
      ? fetchedEventsResult?.result?.message
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidGmailId(userEmail)) {
      setEmailError('Please give a valid Gmail ID (e.g. yourname@gmail.com)');
      return;
    }
    if (timingMode === 'custom' && !customTime) {
      setFormError('Please select a custom start time.');
      return;
    }
    setEmailError(null);
    setFormError(null);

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
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/25 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto hover-scrollbar rounded-[30px] squircle-card p-6 text-[#111827]">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full bg-[#F2F3F6] text-[#6B7280] hover:text-[#111827] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="flex items-center justify-center w-10 h-10 rounded-[14px] mesh-gradient-tile text-white">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-[-0.025em] text-[#111827]">Create Event via Google Calendar MCP</h2>
            <p className="text-[11px] text-[#6B7280]">
              Enter your Gmail ID to fetch or schedule T-60s alerts &amp; T-30s auto-open
            </p>
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#8E929B] mb-1.5">
              <Mail className="w-3.5 h-3.5 text-[#0145F2]" />
              <span>Target Gmail ID</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="email"
                required
                autoFocus
                value={userEmail}
                onChange={(e) => {
                  setUserEmail(e.target.value);
                  if (emailError) setEmailError(null);
                }}
                placeholder="e.g. yourname@gmail.com"
                className={`flex-1 px-3.5 py-2.5 rounded-[16px] bg-white border ${
                  emailError ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-black/10 focus:border-[#0145F2]'
                } text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none font-mono`}
              />
              <button
                type="button"
                onClick={handleFetchClick}
                disabled={isFetchingEvents}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-[16px] bg-[#111827] hover:bg-black text-white font-semibold text-[11px] whitespace-nowrap transition-colors cursor-pointer disabled:opacity-55 shrink-0"
              >
                {isFetchingEvents ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                <span>Fetch Events</span>
              </button>
            </div>
            {emailError && (
              <p className="mt-1.5 text-[11px] font-semibold text-rose-600">{emailError}</p>
            )}

            {fetchedEvents && fetchedEvents.length === 0 && (
              <div className="mt-2.5 rounded-[14px] bg-[#F8FAFC] border border-black/[0.08] px-3 py-2 text-[11px] text-[#475569] font-medium">
                {fetchedMessage || `No events found in Google Calendar for ${userEmail.trim()}.`}
              </div>
            )}

            {fetchedEvents && fetchedEvents.length > 0 && (
              <div className="mt-2.5 rounded-[16px] bg-[#E5EEFF] border border-[#0145F2]/25 p-2.5 space-y-1.5 max-h-36 overflow-y-auto hover-scrollbar">
                <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#4F46E5]">
                  Google Calendar Events for {userEmail.trim()}
                </div>
                {fetchedEvents.map((evt: any, idx: number) => (
                  <div
                    key={evt.id || idx}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[12px] bg-white border border-black/[0.06]"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-[#111827] truncate">{evt.title}</div>
                      <div className="text-[10px] text-[#6B7280] truncate">{evt.start_time_display || evt.start_time}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCreateFromFetched(evt)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full mesh-gradient-cta text-white text-[10px] font-bold shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Create Event</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-[0.06em] text-[#8E929B] mb-1.5">Event Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sprint Review / Client Call"
              className="w-full px-3.5 py-2.5 rounded-[16px] bg-white border border-black/10 focus:border-[#0145F2] text-[#111827] focus:outline-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#8E929B] mb-1.5">
              <Clock className="w-3.5 h-3.5 text-[#0145F2]" />
              <span>When should it start?</span>
            </label>
            <div className="grid grid-cols-3 gap-1.5 mb-2">
              <button
                type="button"
                onClick={() => setTimingMode('65s')}
                className={`py-2 px-2 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                  timingMode === '65s'
                    ? 'mesh-gradient-cta text-white'
                    : 'bg-[#F2F3F6] text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                In 65s (Demo)
              </button>
              <button
                type="button"
                onClick={() => setTimingMode('2m')}
                className={`py-2 px-2 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                  timingMode === '2m'
                    ? 'mesh-gradient-cta text-white'
                    : 'bg-[#F2F3F6] text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                In 2 mins
              </button>
              <button
                type="button"
                onClick={() => setTimingMode('custom')}
                className={`py-2 px-2 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                  timingMode === 'custom'
                    ? 'mesh-gradient-cta text-white'
                    : 'bg-[#F2F3F6] text-[#6B7280] hover:text-[#111827]'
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
                  style={{ colorScheme: 'light' }}
                  className="w-full pl-3.5 pr-9 py-2.5 rounded-[16px] bg-white border border-[#0145F2]/40 focus:border-[#0145F2] text-[#111827] focus:outline-none [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:w-7 [&::-webkit-calendar-picker-indicator]:h-7 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-2"
                />
                <Clock className="w-4 h-4 text-[#0145F2] pointer-events-none absolute right-3.5" />
              </div>
            )}
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#8E929B] mb-1.5">
              <LinkIcon className="w-3.5 h-3.5 text-[#0145F2]" />
              <span>Meeting / Link URL to Open</span>
            </label>
            <input
              type="url"
              required
              value={meetUrl}
              onChange={(e) => setMeetUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[16px] bg-white border border-black/10 focus:border-[#0145F2] text-[#111827] font-mono text-[11px] focus:outline-none"
            />
          </div>

          <div className="rounded-[18px] bg-[#F3F4F6] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              {oauthConnected ? (
                <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[10px] text-[#047857] font-semibold">
                  ● OAuth Linked — Direct App Sync Active
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] text-amber-700 font-semibold">
                  ● OAuth Not Linked — App Template Sync
                </span>
              )}
              {onOpenMCP && (
                <button
                  type="button"
                  onClick={onOpenMCP}
                  className="text-[10px] font-semibold text-[#0145F2] hover:text-[#3E4BFF] underline cursor-pointer shrink-0"
                >
                  {oauthConnected ? 'Manage MCP' : 'Add OAuth Token'}
                </button>
              )}
            </div>

            <label className="flex items-center gap-2 text-[11px] text-[#4B5563] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={openInGoogleCalendarApp}
                onChange={(e) => setOpenInGoogleCalendarApp(e.target.checked)}
                className="rounded border-black/20 bg-white text-[#0145F2] focus:ring-[#0145F2]"
              />
              <span>Open Google Calendar App to confirm event (when OAuth not linked)</span>
            </label>
          </div>

          {formError && (
            <p className="text-[11px] font-semibold text-rose-600">{formError}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-[#6B7280] hover:text-[#111827] font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-full mesh-gradient-cta hover:opacity-95 font-bold text-white transition-all cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Create Event</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
