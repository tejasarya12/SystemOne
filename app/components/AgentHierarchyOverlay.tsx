'use client'

import React, { useState } from 'react';
import { Sparkles, Zap, Calendar, Shield, Bot, Plus, CheckCircle2, Loader2, ArrowRight, X } from 'lucide-react';
import { AgentData, ActiveConnector } from '../hooks/useSystemOneSocket';

interface AgentHierarchyOverlayProps {
  agents: AgentData[];
  activeConnector: ActiveConnector | null;
  zoom?: number;
  scrollX?: number;
  scrollY?: number;
  isCodeCardPresent?: boolean;
  onAddReferenceCodeBox?: () => void;
  onOpenCreateAgent: () => void;
  onOpenMCPModal: () => void;
}

export const AgentHierarchyOverlay: React.FC<AgentHierarchyOverlayProps> = ({
  agents,
  activeConnector,
  zoom = 1,
  scrollX = 0,
  scrollY = 0,
  isCodeCardPresent = true,
  onAddReferenceCodeBox,
  onOpenCreateAgent,
  onOpenMCPModal,
}) => {
  const [dismissedOutputs, setDismissedOutputs] = useState<Record<string, boolean>>({});
  if (!agents || agents.length === 0) return null;

  const ceoAgent = agents.find((a) => a.is_ceo) || agents[0];
  const workerAgents = agents.filter((a) => !a.is_ceo);

  const getAgentScreenCoords = (agent: AgentData) => {
    return {
      x: (agent.x + scrollX) * zoom,
      y: (agent.y + scrollY) * zoom,
      w: (agent.width || 340) * zoom,
      h: (agent.height || 160) * zoom,
    };
  };

  const ceoCoords = getAgentScreenCoords(ceoAgent);
  const ceoCenterX = ceoCoords.x + ceoCoords.w / 2;
  const ceoCenterY = ceoCoords.y + ceoCoords.h;

  const targetAgent = activeConnector?.active
    ? agents.find((a) => a.id === activeConnector.toId)
    : null;
  const targetCoords = targetAgent ? getAgentScreenCoords(targetAgent) : null;
  const targetCenterX = targetCoords ? targetCoords.x + targetCoords.w / 2 : 0;
  const targetCenterY = targetCoords ? targetCoords.y : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-visible">
      {/* Dynamic Animated Connecting Thin Line */}
      {activeConnector?.active && targetCoords && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-20">
          <defs>
            <linearGradient id="agentLineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#c084fc" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.9" />
            </linearGradient>
            <filter id="glow">
              <feGaussianBlur stdDeviation="3" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Main thin connecting line */}
          <path
            d={`M ${ceoCenterX} ${ceoCenterY} C ${ceoCenterX} ${(ceoCenterY + targetCenterY) / 2}, ${targetCenterX} ${(ceoCenterY + targetCenterY) / 2}, ${targetCenterX} ${targetCenterY}`}
            fill="none"
            stroke="url(#agentLineGrad)"
            strokeWidth="2.5"
            strokeDasharray="6 4"
            className="animate-pulse"
            filter="url(#glow)"
          />

          {/* Pulsing Target Dot */}
          <circle cx={targetCenterX} cy={targetCenterY} r="4" fill="#38bdf8" className="animate-ping" />
        </svg>
      )}

      {/* 1. CEO Orchestrator Card */}
      <div
        className="pointer-events-auto absolute transition-all duration-300"
        style={{
          left: `${ceoCoords.x}px`,
          top: `${ceoCoords.y}px`,
          width: `${ceoAgent.width || 380}px`,
          height: `${ceoAgent.height || 130}px`,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
        }}
      >
        <div
          className={`h-full w-full rounded-2xl p-3.5 backdrop-blur-xl border transition-all duration-300 flex flex-col justify-between shadow-2xl ${
            ceoAgent.status === 'decision'
              ? 'bg-purple-950/90 border-purple-400 ring-4 ring-purple-500/40 shadow-[0_0_35px_rgba(168,85,247,0.5)] scale-[1.02]'
              : 'bg-slate-950/85 border-purple-700/60 shadow-purple-950/40 hover:border-purple-500'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-500 text-white shadow-md">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-white font-bold text-xs tracking-wide">{ceoAgent.name}</h3>
                <span className="text-[10px] text-purple-300 font-mono">Model: {ceoAgent.model}</span>
              </div>
            </div>

            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold transition-all ${
                ceoAgent.status === 'decision'
                  ? 'bg-purple-600 text-white animate-pulse'
                  : 'bg-purple-950 text-purple-300 border border-purple-800'
              }`}
            >
              {ceoAgent.status === 'decision' ? '⟳ Routing (tev1:4b)' : '● System-1 Ready'}
            </span>
          </div>

          <p className="text-[11px] text-slate-300 line-clamp-2 mt-1">
            {ceoAgent.last_status_message || ceoAgent.role}
          </p>

          <div className="flex items-center justify-between pt-1 border-t border-purple-900/60 text-[10px] text-purple-300">
            <span>Governance: Concurrency & Intent</span>
            <button
              onClick={onOpenMCPModal}
              className="text-purple-300 hover:text-white underline font-mono cursor-pointer"
            >
              🔌 MCP & Skills
            </button>
          </div>
        </div>
      </div>

      {/* 2. Worker Agents & Custom Agents */}
      {workerAgents.map((agent) => {
        const coords = getAgentScreenCoords(agent);
        const isTarget = activeConnector?.active && activeConnector.toId === agent.id;
        const isBuffering = agent.status === 'buffering' || isTarget;
        const isCompleted = agent.status === 'completed';

        return (
          <div
            key={agent.id}
            className="pointer-events-auto absolute transition-all duration-300"
            style={{
              left: `${coords.x}px`,
              top: `${coords.y}px`,
              width: `${agent.width || 310}px`,
              minHeight: `${agent.height || 145}px`,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
          >
            <div
              className={`h-full w-full rounded-2xl p-3 backdrop-blur-xl border flex flex-col justify-between shadow-xl transition-all duration-300 ${
                isBuffering
                  ? 'bg-slate-950/95 border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_25px_rgba(245,158,11,0.3)] scale-[1.01]'
                  : isCompleted
                  ? 'bg-slate-950/90 border-emerald-500/80 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                  : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center w-6 h-6 rounded-lg bg-slate-800 text-slate-200">
                    {agent.id.includes('code') ? (
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                    ) : agent.id.includes('diagram') ? (
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    ) : agent.id.includes('calendar') ? (
                      <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                    ) : agent.id.includes('sentinel') ? (
                      <Shield className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Bot className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-white font-semibold text-xs truncate max-w-[170px]">{agent.name}</h4>
                    <span className="text-[9px] text-slate-400 font-mono">{agent.model}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {isBuffering && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-950 border border-amber-600/50 text-[10px] text-amber-300 font-mono animate-pulse">
                      <Loader2 className="w-2.5 h-2.5 animate-spin" />
                      <span>Buffering</span>
                    </span>
                  )}
                  {isCompleted && (
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-600/50 text-[10px] text-emerald-300 font-mono">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      <span>Completed</span>
                    </span>
                  )}
                  {!isBuffering && !isCompleted && (
                    <span className="px-1.5 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-[10px] text-slate-400 font-mono">
                      Idle
                    </span>
                  )}
                </div>
              </div>

              {/* Active Skill Step / Role */}
              <div className="my-1">
                {isBuffering && agent.active_skill_step ? (
                  <p className="text-[11px] text-amber-200 font-mono truncate animate-pulse">
                    ⚙️ {agent.active_skill_step}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-300 line-clamp-2">
                    {agent.last_status_message || agent.role}
                  </p>
                )}
              </div>

              {/* Skills Footer */}
              <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-800/80 text-slate-400">
                <span className="truncate">Skill: {agent.skills[0] || 'general'}</span>
                <span className="font-mono text-slate-500">PID: {100 + workerAgents.indexOf(agent) + 1}</span>
              </div>

              {/* Restore Reference Yellow Box Button when user deleted card_c_1 */}
              {agent.id === 'agent_code_fix' && !isCodeCardPresent && onAddReferenceCodeBox && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddReferenceCodeBox();
                  }}
                  className="mt-1.5 w-full flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/70 text-amber-200 text-[10px] font-semibold transition-all cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-amber-300" />
                  <span>Add Reference Yellow Box</span>
                </button>
              )}
            </div>

            {/* Output Displayed Below Agent (compact & dismissible so it stays clear of Calendar row at y=635) */}
            {agent.last_output && !dismissedOutputs[`${agent.id}:${agent.last_output.summary}:${agent.last_output.details?.slice(0, 30) || ''}`] && (
              <div
                className="mt-1.5 w-full rounded-xl bg-slate-900/95 border border-emerald-600/50 p-2 shadow-xl backdrop-blur-md animate-fade-in-up"
              >
                <div className="flex items-center justify-between gap-1.5 text-emerald-400 font-mono text-[9px] font-bold mb-0.5">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>OUTPUT PRODUCED</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const key = `${agent.id}:${agent.last_output?.summary}:${agent.last_output?.details?.slice(0, 30) || ''}`;
                      setDismissedOutputs((prev) => ({ ...prev, [key]: true }));
                    }}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    title="Dismiss output"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="text-[10px] text-slate-200 font-sans line-clamp-2">
                  {agent.last_output.summary}
                </div>
                {agent.last_output.details && (
                  <pre className="mt-1 p-1 rounded bg-black/60 text-[9px] text-slate-300 font-mono overflow-x-auto max-h-12">
                    {agent.last_output.details.substring(0, 140)}
                    {agent.last_output.details.length > 140 ? '...' : ''}
                  </pre>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* 3. '+' Button to Create Custom Agent */}
      <div
        className="pointer-events-auto absolute"
        style={{
          left: `${(60 + workerAgents.length * 330 + scrollX) * zoom}px`,
          top: `${(255 + scrollY) * zoom}px`,
          width: `140px`,
          height: `145px`,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
        }}
      >
        <button
          onClick={onOpenCreateAgent}
          className="h-full w-full rounded-2xl border-2 border-dashed border-slate-700 hover:border-purple-500/80 bg-slate-950/40 hover:bg-purple-950/20 backdrop-blur-md flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-purple-300 transition-all duration-200 cursor-pointer group shadow-lg"
        >
          <div className="w-10 h-10 rounded-full bg-slate-900 group-hover:bg-purple-600/30 flex items-center justify-center transition-colors">
            <Plus className="w-5 h-5 group-hover:scale-110 transition-transform" />
          </div>
          <span className="text-xs font-semibold font-sans">+ Add Agent</span>
          <span className="text-[9px] text-slate-500 font-mono">Custom Skill</span>
        </button>
      </div>
    </div>
  );
};
