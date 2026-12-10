'use client'

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, Zap, Calendar, Shield, Bot, Plus, CheckCircle2, Loader2, ArrowRight, X, AlertCircle } from 'lucide-react';
import { AgentData, ActiveConnector } from '../hooks/useSystemOneSocket';

interface AgentHierarchyOverlayProps {
  agents: AgentData[];
  activeConnector: ActiveConnector | null;
  zoom?: number;
  scrollX?: number;
  scrollY?: number;
  isCodeCardPresent?: boolean;
  terminatedMessage?: { agentName: string; message: string } | null;
  onClearTerminatedMessage?: () => void;
  onAddReferenceCodeBox?: () => void;
  onTerminateAgent?: (agentId: string) => void;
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
  terminatedMessage = null,
  onClearTerminatedMessage,
  onAddReferenceCodeBox,
  onTerminateAgent,
  onOpenCreateAgent,
  onOpenMCPModal,
}) => {
  const [dismissedOutputs, setDismissedOutputs] = useState<Record<string, boolean>>({});
  const [expiredCompletedKeys, setExpiredCompletedKeys] = useState<Record<string, boolean>>({});
  const [confirmStopAgent, setConfirmStopAgent] = useState<AgentData | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(1536);

  useEffect(() => {
    const updateWidth = () => setViewportWidth(window.innerWidth);
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Automatically revert any completed green card back to original idle design after 5 seconds
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    agents.forEach((agent) => {
      if (agent.is_ceo) return;
      const prefix = `${agent.id}:`;
      if (agent.status === 'completed') {
        const key = `${agent.id}:${agent.last_output?.summary || agent.last_status_message || ''}`;
        if (!expiredCompletedKeys[key]) {
          timers.push(
            setTimeout(() => {
              setExpiredCompletedKeys((prev) => ({ ...prev, [key]: true }));
            }, 5000)
          );
        }
      } else {
        setExpiredCompletedKeys((prev) => {
          const hasStale = Object.keys(prev).some((k) => k.startsWith(prefix));
          if (!hasStale) return prev;
          const next = { ...prev };
          Object.keys(next).forEach((k) => {
            if (k.startsWith(prefix)) delete next[k];
          });
          return next;
        });
      }
    });
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [agents, expiredCompletedKeys]);

  if (!agents || agents.length === 0) return null;

  const ceoAgent = agents.find((a) => a.is_ceo) || agents[0];
  const workerAgents = agents.filter((a) => !a.is_ceo);

  const getAgentScreenCoords = (agent: AgentData) => {
    return {
      x: (agent.x + scrollX) * zoom,
      y: (agent.y + scrollY) * zoom,
      w: (agent.width || 278) * zoom,
      h: (agent.height || 145) * zoom,
    };
  };

  // Keep '+ Add Agent' tile anchored cleanly beside the last worker card on Row 0 (when <= 4 workers)
  const addIdx = workerAgents.length;
  const isRow0Add = addIdx <= 4;
  const addTileSceneX = isRow0Add ? 40 + addIdx * 296 : 40 + (addIdx % 4) * 296;
  const addTileSceneY = isRow0Add ? 250 : 735 + Math.floor((addIdx - 4) / 4) * 185;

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
    <div
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      style={{ clipPath: 'inset(48px 76px 96px 8px rounded 18px)' }}
    >
      {/* Dynamic Animated Connecting Thin Line */}
      {activeConnector?.active && targetCoords && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-20">
          <defs>
            <linearGradient id="agentLineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#2563FF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0145F2" stopOpacity="0.95" />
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
            strokeWidth="3"
            strokeDasharray="6 4"
            className="animate-pulse"
            filter="url(#glow)"
          />

          {/* Pulsing Target Dot */}
          <circle cx={targetCenterX} cy={targetCenterY} r="5" fill="#0145F2" className="animate-ping" />
        </svg>
      )}

      {/* 1. CEO Orchestrator Card (Nested Gradient Widget Style) */}
      <div
        className="pointer-events-auto absolute transition-all duration-300"
        style={{
          left: `${ceoCoords.x}px`,
          top: `${ceoCoords.y}px`,
          width: `${ceoAgent.width || 380}px`,
          minHeight: `${ceoAgent.height || 138}px`,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
        }}
      >
        <div
          className={`h-full w-full rounded-[26px] p-[4px] ceo-lumen-gradient transition-all duration-300 flex flex-col justify-between ${
            ceoAgent.status === 'decision'
              ? 'ring-4 ring-[#2554F4]/35 scale-[1.02] shadow-[0_20px_42px_-10px_rgba(37,84,244,0.5)]'
              : 'hover:shadow-[0_18px_38px_-10px_rgba(37,84,244,0.44)]'
          }`}
        >
          {/* Lumen Studio Gradient Header Strip */}
          <div className="flex items-center justify-between px-3 pt-1.5 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-6 h-6 rounded-xl bg-black/15 backdrop-blur-md text-white shadow-inner">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <h3 className="text-white font-display font-semibold text-[14px] tracking-[-0.02em] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]">
                  {ceoAgent.name.replace(/^✦\s*/, '')}
                </h3>
                <span className="text-[10px] text-white/95 font-mono tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]">
                  {ceoAgent.model}
                </span>
              </div>
            </div>

            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-subheading tracking-tight transition-all ${
                ceoAgent.status === 'decision'
                  ? 'bg-[#F7F3EA] text-[#0145F2] shadow-sm animate-pulse'
                  : 'bg-black/20 text-white backdrop-blur-md'
              }`}
            >
              {ceoAgent.status === 'decision' ? '⟳ Routing (tev1:4b)' : '● System-1 Ready'}
            </span>
          </div>

          {/* Nested Milk-White Inner Card */}
          <div className="rounded-[21px] bg-[#F7F3EA] backdrop-blur-md px-3.5 py-2.5 shadow-sm flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9.5px] font-subheading uppercase tracking-[0.06em] text-[#475569]">
                ☀ GOVERNANCE • CONCURRENCY &amp; INTENT
              </span>
              <button
                onClick={onOpenMCPModal}
                className="text-[10px] font-subheading text-[#0145F2] hover:text-[#1547B8] bg-[#E5EEFF] hover:bg-[#D5E3FF] px-2.5 py-0.5 rounded-full transition-colors cursor-pointer"
              >
                MCP &amp; Skills
              </button>
            </div>
            <p className="text-[11.5px] text-[#334155] leading-snug line-clamp-2 font-sans font-semibold">
              <span className="text-[#0F172A]">
                {ceoAgent.last_status_message || ceoAgent.role}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* 2. Worker Agents & Custom Agents */}
      {workerAgents.map((agent) => {
        const coords = getAgentScreenCoords(agent);
        const isTarget = activeConnector?.active && activeConnector.toId === agent.id;
        const isBuffering = agent.status === 'buffering' || isTarget;
        const outputKey = `${agent.id}:${agent.status}:${agent.last_output?.summary || ''}:${agent.last_output?.details?.slice(0, 30) || ''}`;
        const completedExpireKey = `${agent.id}:${agent.last_output?.summary || agent.last_status_message || ''}`;
        const isStopped = agent.status === 'stopped' && !isBuffering && !dismissedOutputs[outputKey];
        const isCompleted = agent.status === 'completed' && !isBuffering && !expiredCompletedKeys[completedExpireKey];
        const showCompletedDrawer = isCompleted && !dismissedOutputs[outputKey];

        return (
          <div
            key={agent.id}
            className="pointer-events-auto absolute transition-all duration-300"
            style={{
              left: `${coords.x}px`,
              top: `${coords.y}px`,
              width: `${agent.width || 278}px`,
              minHeight: `${agent.height || 145}px`,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
          >
            {/* STATE B: Buffering (Liquid Glass with Skin-Peach/Pink/Blue Palette + Flowing Water Perimeter) */}
            {isBuffering ? (
              <div className="w-full liquid-water-shell transition-all duration-300 scale-[1.01]">
                <div className="w-full liquid-glass-card p-3.5 text-white flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#F7F3EA]/20 backdrop-blur-md text-[#F7F3EA] shrink-0 border border-[#F7F3EA]/35">
                        <Loader2 className="w-4 h-4 animate-spin text-[#93C5FD]" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-[#F7F3EA] font-display font-semibold text-[13.5px] tracking-[-0.02em] truncate max-w-[148px]">
                          {agent.name.replace(/^[^\w\s]+\s*/, '')}
                        </h4>
                        <div className="text-[10px] text-[#DCE7FF] font-mono truncate">
                          {agent.model} • Executing
                        </div>
                      </div>
                    </div>

                    {/* Circular Stop Coworker '×' Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmStopAgent(agent);
                      }}
                      className="w-7 h-7 rounded-full bg-white/20 hover:bg-[#FF2E4C] border border-white/35 flex items-center justify-center text-white transition-all cursor-pointer shrink-0 shadow-sm"
                      title="Stop this coworker"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] text-white/95 font-medium truncate">
                    ⚙️ {agent.active_skill_step || agent.last_status_message || 'Executing task...'}
                  </p>

                  {/* Flowing Liquid Progress Bar */}
                  <div className="w-full h-4 rounded-full bg-black/35 border border-white/20 p-0.5 overflow-hidden">
                    <div className="h-full w-[76%] rounded-full liquid-progress-bar" />
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-white/75 font-medium">
                    <span className="truncate">Skill: <span className="text-white font-semibold">{agent.skills[0] || 'general'}</span></span>
                    <span className="font-mono">PID {100 + workerAgents.indexOf(agent) + 1}</span>
                  </div>
                </div>
              </div>
            ) : isStopped ? (
              /* STATE D: Stopped Coworker Card + Vibrant Red 'Coworker was stopped' Drawer */
              <div className="w-full rounded-[28px] stopped-red-shell p-[4px] transition-all duration-500 ease-out">
                <div className="relative rounded-[24px] stopped-dark-card p-3.5 text-white overflow-hidden">
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex items-center justify-center w-8 h-8 rounded-[12px] bg-[#FF2E4C]/25 border border-[#FF4D6A]/55 text-[#FF6B81] shrink-0">
                        <AlertCircle className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-bold uppercase tracking-[0.06em] text-white/55 truncate">
                          {agent.model}
                        </div>
                        <h4 className="text-white font-bold text-[14px] tracking-[-0.02em] truncate max-w-[155px]">
                          {agent.name.replace(/^[^\w\s]+\s*/, '')}
                        </h4>
                      </div>
                    </div>

                    <span className="px-2.5 py-0.5 rounded-full bg-[#FF2E4C]/25 border border-[#FF4D6A]/55 text-[10px] text-[#FF8FA3] font-bold shrink-0">
                      ⛔ Stopped
                    </span>
                  </div>

                  <p className="relative z-10 mt-2 text-[11px] text-white/80 line-clamp-2 leading-snug">
                    {agent.role}
                  </p>

                  <div className="relative z-10 flex items-center justify-between text-[10px] pt-2 mt-2 border-t border-white/10 text-white/60">
                    <span className="truncate">Skill: <span className="text-white font-semibold">{agent.skills[0] || 'general'}</span></span>
                    <span className="font-mono">PID {100 + workerAgents.indexOf(agent) + 1}</span>
                  </div>
                </div>

                {/* Sliding Vibrant Red Message Area */}
                <div className="px-3 pt-2.5 pb-2.5 text-white animate-slide-down-ease">
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="text-[12px] font-extrabold text-white tracking-[-0.02em]">
                      ⛔ Coworker was stopped
                    </span>
                    <button
                      type="button"
                      onClick={() => setDismissedOutputs((prev) => ({ ...prev, [outputKey]: true }))}
                      className="w-5 h-5 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white cursor-pointer"
                      title="Return coworker card to Idle"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-[10.5px] font-medium text-white/90 leading-snug">
                    Task halted safely. Coworker remains ready on canvas.
                  </div>
                </div>
              </div>
            ) : isCompleted ? (
              /* STATE C: Completed Analytic Dark Card + Smooth Ease-Out Sliding Green Output Drawer (Graph Removed) */
              <div className="w-full rounded-[28px] analytic-green-shell p-[4px] transition-all duration-500 ease-out">
                {/* Clean Upper Dark Analytic Card */}
                <div className="relative rounded-[24px] analytic-dark-card p-3.5 text-white overflow-hidden">

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex items-center justify-center w-8 h-8 rounded-[12px] bg-[#5CFF3B]/20 border border-[#5CFF3B]/45 text-[#5CFF3B] shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-bold uppercase tracking-[0.06em] text-white/55 truncate">
                          {agent.model}
                        </div>
                        <h4 className="text-white font-bold text-[14px] tracking-[-0.02em] truncate max-w-[155px]">
                          {agent.name.replace(/^[^\w\s]+\s*/, '')}
                        </h4>
                      </div>
                    </div>

                    <span className="px-2.5 py-0.5 rounded-full bg-[#5CFF3B]/20 border border-[#5CFF3B]/50 text-[10px] text-[#7CFF63] font-bold shrink-0">
                      ✓ 100%
                    </span>
                  </div>

                  <p className="relative z-10 mt-2 text-[11px] text-white/80 line-clamp-2 leading-snug">
                    {agent.last_status_message || agent.role}
                  </p>

                  <div className="relative z-10 flex items-center justify-between text-[10px] pt-2 mt-2 border-t border-white/10 text-white/60">
                    <span className="truncate">Skill: <span className="text-white font-semibold">{agent.skills[0] || 'general'}</span></span>
                    <span className="font-mono">PID {100 + workerAgents.indexOf(agent) + 1}</span>
                  </div>

                  {agent.id === 'agent_code_fix' && !isCodeCardPresent && onAddReferenceCodeBox && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddReferenceCodeBox();
                      }}
                      className="relative z-10 mt-2 w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[14px] mesh-gradient-cta text-white text-[11px] font-semibold transition-transform active:scale-95 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Reference Yellow Box</span>
                    </button>
                  )}
                </div>

                {/* Sliding Vibrant Green Drawer (ease-out transition showing completed task message & details) */}
                {agent.last_output && (
                  <div
                    className={`overflow-hidden transition-all duration-500 ease-out ${
                      showCompletedDrawer
                        ? 'max-h-48 opacity-100 translate-y-0 px-3 pt-2.5 pb-2.5 animate-slide-down-ease'
                        : 'max-h-0 opacity-0 -translate-y-2 px-3 py-0'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12px] font-extrabold text-[#0B1F06] tracking-[-0.02em]">
                          ✓ Task Completed
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#3AD61C] text-[#071A03] text-[9.5px] font-bold">
                          OUTPUT
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDismissedOutputs((prev) => ({ ...prev, [outputKey]: true }))}
                        className="w-5 h-5 rounded-full bg-black/10 hover:bg-black/20 flex items-center justify-center text-[#0A2605] cursor-pointer"
                        title="Dismiss output"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-[11px] font-bold text-[#092104] leading-snug line-clamp-2">
                      {agent.last_output.summary}
                    </div>
                    {agent.last_output.details && (
                      <pre className="mt-1.5 p-1.5 rounded-xl bg-black/15 text-[9.5px] font-semibold text-[#061803] font-mono overflow-x-auto hover-scrollbar max-h-12">
                        {agent.last_output.details.substring(0, 140)}
                        {agent.last_output.details.length > 140 ? '...' : ''}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* STATE A: Idle Worker Card (Electric Blue Frame + Milk White Inner Card) */
              <div className="h-full w-full rounded-[26px] p-[3.5px] mesh-gradient-tile flex flex-col justify-between transition-all duration-300 hover:shadow-[0_18px_36px_-8px_rgba(1,69,242,0.44)]">
                {/* Electric Blue Header */}
                <div className="flex items-center justify-between gap-2 px-2.5 pt-1.5 pb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex items-center justify-center w-7 h-7 rounded-[10px] bg-[#F7F3EA]/20 backdrop-blur-md text-[#F7F3EA] shrink-0">
                      {agent.id.includes('code') ? (
                        <Zap className="w-3.5 h-3.5" />
                      ) : agent.id.includes('diagram') ? (
                        <Sparkles className="w-3.5 h-3.5" />
                      ) : agent.id.includes('calendar') ? (
                        <Calendar className="w-3.5 h-3.5" />
                      ) : agent.id.includes('sentinel') ? (
                        <Shield className="w-3.5 h-3.5" />
                      ) : (
                        <Bot className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-[#F7F3EA] font-display font-semibold text-[13px] tracking-[-0.02em] truncate max-w-[155px] drop-shadow-sm">
                        {agent.name.replace(/^[^\w\s]+\s*/, '')}
                      </h4>
                      <div className="text-[9px] font-mono text-[#E0EAFF] truncate">
                        {agent.model}
                      </div>
                    </div>
                  </div>

                  <span className="px-2.5 py-0.5 rounded-full bg-[#F7F3EA]/20 backdrop-blur-md text-[10px] text-[#F7F3EA] font-subheading shrink-0">
                    Idle
                  </span>
                </div>

                {/* Warm Milk White Nested Inner Card */}
                <div className="rounded-[21px] bg-[#F7F3EA] backdrop-blur-md p-3 shadow-sm flex flex-col justify-between gap-1.5">
                  <p className="text-[11px] text-[#1E293B] line-clamp-2 leading-snug font-sans font-semibold">
                    {agent.last_status_message || agent.role}
                  </p>

                  <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-[#0145F2]/10 text-[#64748B]">
                    <span className="truncate font-subheading">
                      Skill: <span className="text-[#0145F2] font-mono">{agent.skills[0] || 'general'}</span>
                    </span>
                    <span className="font-mono text-[#475569]">PID {100 + workerAgents.indexOf(agent) + 1}</span>
                  </div>

                  {agent.id === 'agent_code_fix' && !isCodeCardPresent && onAddReferenceCodeBox && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddReferenceCodeBox();
                      }}
                      className="mt-1 w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[14px] mesh-gradient-cta text-[#F7F3EA] text-[11px] font-subheading transition-transform active:scale-95 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Reference Yellow Box</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Vibrant Red Terminated Coworker Banner */}
      {terminatedMessage && (
        <div
          className="pointer-events-auto fixed left-1/2 -translate-x-1/2 z-40 animate-fade-in-up"
          style={{ top: '68px' }}
        >
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#FF2E4C] via-[#F43F5E] to-[#E11D48] text-white border border-rose-300/60 shadow-[0_16px_34px_-6px_rgba(239,68,68,0.55)]">
            <AlertCircle className="w-4 h-4 text-white shrink-0" />
            <span className="text-xs font-bold tracking-[-0.01em] whitespace-nowrap">
              {terminatedMessage.message}
            </span>
            {onClearTerminatedMessage && (
              <button
                type="button"
                onClick={onClearTerminatedMessage}
                className="w-5 h-5 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Dialog rendered in document.body Portal above all overlays */}
      {confirmStopAgent &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="pointer-events-auto fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/35 backdrop-blur-md animate-fade-in">
            <div className="w-full max-w-sm rounded-[28px] bg-white border border-black/10 shadow-[0_28px_60px_-12px_rgba(15,23,42,0.35)] p-6 text-[#111827] animate-fade-in-up">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold tracking-[-0.02em] text-[#111827]">
                  Stop Coworker
                </h3>
              </div>
              <p className="mt-3 text-[13.5px] font-medium text-[#1F2937] leading-relaxed">
                Do you really want to stop{' '}
                <span className="font-bold text-[#111827]">
                  {confirmStopAgent.name.replace(/^[^\w\s]+\s*/, '')}
                </span>{' '}
                coworker?
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                This will immediately stop its running task while keeping the coworker on the canvas.
              </p>
              <div className="flex items-center justify-end gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setConfirmStopAgent(null)}
                  className="px-4 py-2 rounded-full bg-[#F2F3F6] hover:bg-[#E5E7EB] text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTerminateAgent?.(confirmStopAgent.id);
                    setConfirmStopAgent(null);
                  }}
                  className="px-4 py-2 rounded-full bg-[#EF4444] hover:bg-[#DC2626] text-xs font-bold text-white shadow-md shadow-rose-500/30 transition-colors cursor-pointer"
                >
                  Yes, Stop
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 3. '+' Squircle Tile to Create Custom Agent (bounded inside reachable scene) */}
      <div
        className="pointer-events-auto absolute"
        style={{
          left: `${(addTileSceneX + scrollX) * zoom}px`,
          top: `${(addTileSceneY + scrollY) * zoom}px`,
          width: `140px`,
          height: `145px`,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
        }}
      >
        <button
          onClick={onOpenCreateAgent}
          className="h-full w-full rounded-[28px] squircle-card hover:scale-[1.03] active:scale-95 flex flex-col items-center justify-center gap-2 text-[#6B7280] hover:text-[#111827] transition-all duration-200 cursor-pointer group"
        >
          <svg
            className="w-10 h-10 drop-shadow-[0_6px_14px_rgba(108,107,255,0.36)] group-hover:scale-110 transition-transform"
            viewBox="0 0 32 32"
            fill="none"
          >
            <defs>
              <linearGradient id="plusTileGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#2B6BFF" />
                <stop offset="55%" stopColor="#0145F2" />
                <stop offset="100%" stopColor="#1547B8" />
              </linearGradient>
            </defs>
            <path
              d="M16 6V26M6 16H26"
              stroke="url(#plusTileGrad)"
              strokeWidth="5.2"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[11.5px] font-subheading tracking-[-0.02em] text-[#0145F2]">Add Agent</span>
        </button>
      </div>
    </div>
  );
};
