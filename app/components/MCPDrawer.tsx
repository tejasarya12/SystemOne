'use client'

import React, { useState, useEffect } from 'react';
import { X, Calendar, FolderTree, BookOpen, ChevronRight, RefreshCw } from 'lucide-react';
import { MCPServerData, SkillData } from '../hooks/useSystemOneSocket';

interface MCPDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mcpServers: MCPServerData[];
  skills: SkillData[];
  lastMcpResult?: any;
  calendarAuthStatus?: { oauth_connected: boolean; official_mcp_endpoint?: string };
  onSaveGoogleToken?: (token: string) => void;
  onCallMCP: (connector: string, tool: string, args: Record<string, any>) => void;
}

export const MCPDrawer: React.FC<MCPDrawerProps> = ({
  isOpen,
  onClose,
  mcpServers,
  skills,
  lastMcpResult,
  calendarAuthStatus,
  onSaveGoogleToken,
  onCallMCP,
}) => {
  const [activeTab, setActiveTab] = useState<'mcp' | 'skills'>('mcp');
  const [targetGmail, setTargetGmail] = useState('developer@gmail.com');
  const [oauthTokenInput, setOauthTokenInput] = useState('');
  const [tokenSavedMsg, setTokenSavedMsg] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedSkill, setExpandedSkill] = useState<string | null>(skills[0]?.skill_id || null);

  useEffect(() => {
    if (lastMcpResult) {
      setIsLoading(false);
    }
  }, [lastMcpResult]);

  if (!isOpen) return null;

  const handleFetchCalendar = () => {
    setIsLoading(true);
    onCallMCP('google-calendar-mcp', 'fetch_calendar_events', {
      user_email: targetGmail,
      max_results: 4,
    });
  };

  const handleListFiles = () => {
    setIsLoading(true);
    onCallMCP('filesystem-mcp', 'list_files', { directory: '.' });
  };

  const gcalEvents =
    lastMcpResult?.connector === 'google-calendar-mcp' ? lastMcpResult?.result?.events : null;
  const gcalUser =
    lastMcpResult?.connector === 'google-calendar-mcp' ? lastMcpResult?.result?.user_email : targetGmail;
  const fsItems =
    lastMcpResult?.connector === 'filesystem-mcp' ? lastMcpResult?.result?.items : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-xl h-full bg-slate-950 border-l border-slate-800 p-6 shadow-2xl flex flex-col justify-between overflow-y-auto">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span>🔌 Model Context Protocol (MCP) & Skills</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Standardized external tool integration & Claude-style execution procedures
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mt-4 p-1 rounded-xl bg-slate-900 border border-slate-800">
            <button
              onClick={() => setActiveTab('mcp')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'mcp'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              MCP Connectors (Google Calendar)
            </button>
            <button
              onClick={() => setActiveTab('skills')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'skills'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Agent Skills (Step-by-Step Order)
            </button>
          </div>

          {/* Tab 1: MCP Connectors */}
          {activeTab === 'mcp' && (
            <div className="mt-5 space-y-4">
              {/* Google Calendar MCP */}
              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-cyan-950 text-cyan-400 border border-cyan-800/50">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-white font-semibold text-xs">google-calendar-mcp</h4>
                      <p className="text-[10px] text-slate-400">
                        Fetches schedule, Meet links, and agendas for target Gmail user
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-800 text-[10px] text-emerald-300 font-mono">
                    {calendarAuthStatus?.oauth_connected ? '● OAuth Linked' : '● Connected'}
                  </span>
                </div>

                {/* Official Google Calendar MCP OAuth2 Token */}
                <div className="mt-3 pt-3 border-t border-slate-800/80">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-slate-300 font-medium">
                      Google Calendar Official MCP OAuth2 Bearer Token:
                    </label>
                    <span className="text-[10px] font-mono text-slate-400">
                      {calendarAuthStatus?.oauth_connected ? 'Direct Sync On' : 'Template Link Fallback'}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 mb-2">
                    Endpoint:{' '}
                    <span className="font-mono text-slate-400">
                      {calendarAuthStatus?.official_mcp_endpoint || 'https://calendarmcp.googleapis.com/mcp/v1'}
                    </span>{' '}
                    (see{' '}
                    <a
                      href="https://developers.google.com/workspace/calendar/api/guides/configure-mcp-server"
                      target="_blank"
                      rel="noreferrer"
                      className="text-cyan-400 underline"
                    >
                      Google Calendar MCP setup guide
                    </a>
                    )
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      value={oauthTokenInput}
                      onChange={(e) => setOauthTokenInput(e.target.value)}
                      placeholder="Paste Google OAuth2 Access Token (ya29...)"
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!oauthTokenInput.trim() || !onSaveGoogleToken) return;
                        onSaveGoogleToken(oauthTokenInput.trim());
                        setOauthTokenInput('');
                        setTokenSavedMsg(true);
                        setTimeout(() => setTokenSavedMsg(false), 2500);
                      }}
                      disabled={!oauthTokenInput.trim() || !onSaveGoogleToken}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 font-semibold text-xs text-white transition-all cursor-pointer disabled:opacity-50"
                    >
                      {tokenSavedMsg ? 'Saved ✓' : 'Save Token'}
                    </button>
                  </div>
                </div>

                {/* Query Gmail User */}
                <div className="mt-3 pt-3 border-t border-slate-800/80">
                  <label className="block text-[11px] text-slate-300 font-medium mb-1.5">
                    Query Calendar for Target Gmail User:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={targetGmail}
                      onChange={(e) => setTargetGmail(e.target.value)}
                      placeholder="e.g. user@gmail.com"
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
                    />
                    <button
                      onClick={handleFetchCalendar}
                      disabled={isLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 font-semibold text-xs text-white transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Calendar className="w-3.5 h-3.5" />}
                      <span>Fetch via MCP</span>
                    </button>
                  </div>
                </div>

                {/* MCP Output */}
                {gcalEvents && (
                  <div className="mt-3 p-3 rounded-xl bg-slate-950 border border-cyan-900/60 font-mono text-[11px] text-slate-300">
                    <div className="text-cyan-400 font-bold mb-1">
                      ✓ Retrieved {gcalEvents.length} events for {gcalUser}:
                    </div>
                    {gcalEvents.map((e: any, i: number) => (
                      <div key={i} className="flex items-center justify-between py-1 border-b border-slate-900 last:border-none">
                        <span>🕒 {e.start_time_display || e.start_time}: {e.title}</span>
                        {e.meet_url && (
                          <a href={e.meet_url} target="_blank" rel="noreferrer" className="text-cyan-400 underline text-[10px] ml-2 shrink-0">
                            Join Meet
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Filesystem MCP */}
              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-purple-950 text-purple-400 border border-purple-800/50">
                      <FolderTree className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-white font-semibold text-xs">filesystem-mcp</h4>
                      <p className="text-[10px] text-slate-400">
                        Safe workspace file reading, writing, and directory traversal
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleListFiles}
                    className="px-2.5 py-1 rounded-lg bg-purple-700 hover:bg-purple-600 text-[10px] font-semibold text-white cursor-pointer"
                  >
                    List Workspace
                  </button>
                </div>
                {fsItems && (
                  <div className="mt-3 p-2.5 rounded-xl bg-slate-950 border border-purple-900/60 font-mono text-[10px] text-slate-300 max-h-28 overflow-y-auto">
                    {fsItems.join(', ')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Claude Agent Skills */}
          {activeTab === 'skills' && (
            <div className="mt-5 space-y-3">
              <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-800/40 text-[11px] text-purple-200">
                Skills define the strict step-by-step procedures agents must follow to execute tasks autonomously.
              </div>

              {skills.map((sk) => {
                const isExpanded = expandedSkill === sk.skill_id;
                return (
                  <div
                    key={sk.skill_id}
                    className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden transition-all"
                  >
                    <div
                      onClick={() => setExpandedSkill(isExpanded ? null : sk.skill_id)}
                      className="flex items-center justify-between p-3.5 cursor-pointer hover:bg-slate-800/40"
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-purple-400" />
                        <div>
                          <h4 className="text-white font-semibold text-xs">{sk.name}</h4>
                          <span className="text-[10px] text-slate-400">{sk.steps.length} sequential execution steps</span>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                      />
                    </div>

                    {isExpanded && (
                      <div className="p-4 pt-1 border-t border-slate-800/80 bg-slate-950/60">
                        <p className="text-[11px] text-slate-300 mb-3">{sk.description}</p>
                        <h5 className="text-[10px] uppercase font-mono tracking-wider text-purple-400 mb-2">
                          Step-by-Step Execution Plan:
                        </h5>
                        <div className="space-y-1.5">
                          {sk.steps.map((st, idx) => (
                            <div key={idx} className="flex items-start gap-2 text-[11px] text-slate-200">
                              <span className="w-4 h-4 rounded-full bg-purple-950 text-purple-300 border border-purple-800 flex items-center justify-center text-[9px] shrink-0 font-mono mt-0.5">
                                {idx + 1}
                              </span>
                              <span>{st}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-800 text-center text-[11px] text-slate-500 font-mono">
          System One Mini OS • 100% Local Ollama • Port 11434
        </div>
      </div>
    </div>
  );
};
