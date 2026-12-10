'use client'

import React, { useState, useEffect } from 'react';
import { X, Calendar, FolderTree, BookOpen, ChevronRight, RefreshCw, Github, Globe } from 'lucide-react';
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
  const [githubQuery, setGithubQuery] = useState('c memory allocation free');
  const [webSearchQuery, setWebSearchQuery] = useState('saas architecture');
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
  const ghRepos =
    lastMcpResult?.connector === 'github-mcp' ? lastMcpResult?.result?.repositories : null;
  const webFeatures =
    lastMcpResult?.connector === 'web-search-mcp' ? lastMcpResult?.result : null;

  const handleSearchGitHub = () => {
    setIsLoading(true);
    onCallMCP('github-mcp', 'search_code_snippets', { query: githubQuery, language: 'C' });
  };

  const handleWebSearch = () => {
    setIsLoading(true);
    onCallMCP('web-search-mcp', 'search_concept_features', { query: webSearchQuery });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-xl h-full bg-[#F8F8FA] border-l border-black/10 p-6 shadow-2xl flex flex-col justify-between overflow-y-auto hover-scrollbar text-[#111827]">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-black/[0.06]">
            <div>
              <h2 className="text-lg font-bold tracking-[-0.025em] text-[#111827] flex items-center gap-2">
                <span>🔌 Model Context Protocol (MCP) &amp; Skills</span>
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Standardized external tool integration &amp; execution procedures
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-white text-[#6B7280] hover:text-[#111827] shadow-sm transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mt-4 p-1.5 rounded-full bg-[#EAECEF]">
            <button
              onClick={() => setActiveTab('mcp')}
              className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'mcp'
                  ? 'mesh-gradient-cta text-white'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              MCP Connectors (Google Calendar)
            </button>
            <button
              onClick={() => setActiveTab('skills')}
              className={`flex-1 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'skills'
                  ? 'mesh-gradient-cta text-white'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Agent Skills (Step-by-Step Order)
            </button>
          </div>

          {/* Tab 1: MCP Connectors */}
          {activeTab === 'mcp' && (
            <div className="mt-5 space-y-4">
              {/* Google Calendar MCP */}
              <div className="rounded-[24px] squircle-card p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-[12px] mesh-gradient-tile text-white">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-[#111827] font-bold text-xs tracking-tight">google-calendar-mcp</h4>
                      <p className="text-[10.5px] text-[#6B7280]">
                        Fetches schedule, Meet links, and agendas for target Gmail user
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[10px] text-[#047857] font-semibold">
                    {calendarAuthStatus?.oauth_connected ? '● OAuth Linked' : '● Connected'}
                  </span>
                </div>

                {/* Official Google Calendar MCP OAuth2 Token */}
                <div className="mt-3 pt-3 border-t border-black/[0.06]">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10.5px] text-[#111827] font-semibold">
                      Google Calendar Official MCP OAuth2 Bearer Token:
                    </label>
                    <span className="text-[10px] font-semibold text-[#6B7280]">
                      {calendarAuthStatus?.oauth_connected ? 'Direct Sync On' : 'Template Link Fallback'}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#8E929B] mb-2">
                    Endpoint:{' '}
                    <span className="font-mono text-[#6B7280]">
                      {calendarAuthStatus?.official_mcp_endpoint || 'https://calendarmcp.googleapis.com/mcp/v1'}
                    </span>{' '}
                    (see{' '}
                    <a
                      href="https://developers.google.com/workspace/calendar/api/guides/configure-mcp-server"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#0145F2] underline font-medium"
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
                      className="flex-1 px-3 py-1.5 rounded-[14px] bg-white border border-black/10 text-xs text-[#111827] focus:outline-none focus:border-[#0145F2] font-mono"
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
                      className="px-3.5 py-1.5 rounded-[14px] bg-[#10B981] hover:bg-[#059669] font-semibold text-xs text-white transition-all cursor-pointer disabled:opacity-50"
                    >
                      {tokenSavedMsg ? 'Saved ✓' : 'Save Token'}
                    </button>
                  </div>
                </div>

                {/* Query Gmail User */}
                <div className="mt-3 pt-3 border-t border-black/[0.06]">
                  <label className="block text-[10.5px] text-[#111827] font-semibold mb-1.5">
                    Query Calendar for Target Gmail User:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={targetGmail}
                      onChange={(e) => setTargetGmail(e.target.value)}
                      placeholder="e.g. user@gmail.com"
                      className="flex-1 px-3 py-1.5 rounded-[14px] bg-white border border-black/10 text-xs text-[#111827] focus:outline-none focus:border-[#0145F2] font-mono"
                    />
                    <button
                      onClick={handleFetchCalendar}
                      disabled={isLoading}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[14px] mesh-gradient-cta hover:opacity-95 font-semibold text-xs text-white transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Calendar className="w-3.5 h-3.5" />}
                      <span>Fetch via MCP</span>
                    </button>
                  </div>
                </div>

                {/* MCP Output */}
                {gcalEvents && (
                  <div className="mt-3 p-3 rounded-2xl bg-[#F3F4F6] font-mono text-[11px] text-[#374151]">
                    <div className="text-[#0145F2] font-bold mb-1">
                      ✓ Retrieved {gcalEvents.length} events for {gcalUser}:
                    </div>
                    {gcalEvents.map((e: any, i: number) => (
                      <div key={i} className="flex items-center justify-between py-1 border-b border-black/5 last:border-none">
                        <span>🕒 {e.start_time_display || e.start_time}: {e.title}</span>
                        {e.meet_url && (
                          <a href={e.meet_url} target="_blank" rel="noreferrer" className="text-[#0145F2] underline text-[10px] ml-2 shrink-0">
                            Join Meet
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Filesystem MCP */}
              <div className="rounded-[24px] squircle-card p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-[12px] bg-[#E5EEFF] text-[#0145F2]">
                      <FolderTree className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-[#111827] font-bold text-xs">filesystem-mcp</h4>
                      <p className="text-[10.5px] text-[#6B7280]">
                        Safe workspace file reading, writing, and directory traversal
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleListFiles}
                    className="px-3 py-1.5 rounded-full bg-[#111827] hover:bg-black text-[10.5px] font-semibold text-white cursor-pointer"
                  >
                    List Workspace
                  </button>
                </div>
                {fsItems && (
                  <div className="mt-3 p-2.5 rounded-xl bg-[#F3F4F6] text-[10.5px] font-mono text-[#374151] max-h-28 overflow-y-auto hover-scrollbar">
                    {fsItems.slice(0, 8).map((f: any, idx: number) => (
                      <div key={idx}>{f.name || f}</div>
                    ))}
                  </div>
                )}
              </div>

              {/* GitHub MCP */}
              <div className="rounded-[24px] squircle-card p-4">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <div className="p-2 rounded-[12px] bg-[#E5EEFF] text-[#111827]">
                    <Github className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-[#111827] font-bold text-xs">github-mcp</h4>
                    <p className="text-[10.5px] text-[#6B7280]">
                      Read GitHub repositories &amp; C code references for System-2 code generation and repair
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={githubQuery}
                    onChange={(e) => setGithubQuery(e.target.value)}
                    placeholder="e.g. even odd C program, malloc free"
                    className="flex-1 px-3 py-1.5 rounded-[14px] bg-white border border-black/10 text-xs text-[#111827] focus:outline-none focus:border-[#0145F2] font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleSearchGitHub}
                    className="px-3.5 py-1.5 rounded-[14px] mesh-gradient-cta text-white font-semibold text-xs cursor-pointer"
                  >
                    Search GitHub
                  </button>
                </div>
                {ghRepos && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-[#F3F4F6] text-[10.5px] text-[#374151] space-y-1">
                    {ghRepos.map((r: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold truncate">{r.full_name}</span>
                        <a href={r.url} target="_blank" rel="noreferrer" className="text-[#0145F2] underline shrink-0">
                          Open
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Web Search MCP */}
              <div className="rounded-[24px] squircle-card p-4">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <div className="p-2 rounded-[12px] bg-[#ECFDF5] text-[#059669]">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-[#111827] font-bold text-xs">web-search-mcp</h4>
                    <p className="text-[10.5px] text-[#6B7280]">
                      Extract internet concept &amp; architecture features for smart diagram generation
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={webSearchQuery}
                    onChange={(e) => setWebSearchQuery(e.target.value)}
                    placeholder="e.g. SaaS architecture, Forest ecosystem"
                    className="flex-1 px-3 py-1.5 rounded-[14px] bg-white border border-black/10 text-xs text-[#111827] focus:outline-none focus:border-[#0145F2]"
                  />
                  <button
                    type="button"
                    onClick={handleWebSearch}
                    className="px-3.5 py-1.5 rounded-[14px] bg-[#111827] hover:bg-black text-white font-semibold text-xs cursor-pointer"
                  >
                    Search Concept
                  </button>
                </div>
                {webFeatures?.features && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-[#F3F4F6] text-[10.5px] text-[#374151]">
                    <div className="font-bold text-[#059669] mb-1">Extracted Features:</div>
                    <div className="flex flex-wrap gap-1">
                      {webFeatures.features.map((f: string, idx: number) => (
                        <span key={idx} className="px-2 py-0.5 rounded-full bg-white border border-black/10 font-mono text-[10px]">
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Claude Agent Skills */}
          {activeTab === 'skills' && (
            <div className="mt-5 space-y-3">
              <div className="p-3 rounded-2xl bg-[#E5EEFF] text-[11px] text-[#4F46E5] font-medium">
                Skills define the strict step-by-step procedures agents must follow to execute tasks autonomously.
              </div>

              {skills.map((sk) => {
                const isExpanded = expandedSkill === sk.skill_id;
                return (
                  <div
                    key={sk.skill_id}
                    className="rounded-[22px] squircle-card overflow-hidden transition-all"
                  >
                    <div
                      onClick={() => setExpandedSkill(isExpanded ? null : sk.skill_id)}
                      className="flex items-center justify-between p-3.5 cursor-pointer hover:bg-black/[0.02]"
                    >
                      <div className="flex items-center gap-2.5">
                        <BookOpen className="w-4 h-4 text-[#0145F2]" />
                        <div>
                          <h4 className="text-[#111827] font-bold text-xs">{sk.name}</h4>
                          <span className="text-[10px] text-[#8E929B]">{sk.steps.length} sequential execution steps</span>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 text-[#8E929B] transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                      />
                    </div>

                    {isExpanded && (
                      <div className="p-4 pt-2 border-t border-black/[0.05] bg-white/70">
                        <p className="text-[11px] text-[#6B7280] mb-3">{sk.description}</p>
                        <h5 className="text-[9.5px] uppercase font-bold tracking-[0.06em] text-[#0145F2] mb-2">
                          Step-by-Step Execution Plan:
                        </h5>
                        <div className="space-y-1.5">
                          {sk.steps.map((st, idx) => (
                            <div key={idx} className="flex items-start gap-2 text-[11px] text-[#111827]">
                              <span className="w-4 h-4 rounded-full bg-[#E5EEFF] text-[#0145F2] flex items-center justify-center text-[9px] shrink-0 font-bold mt-0.5">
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
        <div className="pt-4 border-t border-black/[0.06] text-center text-[11px] text-[#8E929B] font-medium">
          System One Mini OS • 100% Local Ollama • Port 11434
        </div>
      </div>
    </div>
  );
};
