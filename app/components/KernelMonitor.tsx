'use client'

import React, { useState } from 'react';
import { Cpu, Layers, Lock, Unlock, ShieldCheck, ChevronDown, ChevronUp, Server } from 'lucide-react';
import { KernelMetrics } from '../hooks/useSystemOneSocket';

interface KernelMonitorProps {
  metrics: KernelMetrics;
  isConnected: boolean;
}

export const KernelMonitor: React.FC<KernelMonitorProps> = ({ metrics, isConnected }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const isMutexLocked = metrics.mutex === 'LOCKED';
  const pidString = metrics.pids.join(', ');

  return (
    <div className="fixed top-4 right-4 z-50 select-none">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2.5 px-4 py-2 rounded-full squircle-pill text-[#111827] text-xs font-medium transition-all duration-200 hover:scale-[1.01] group cursor-pointer"
      >
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
          <span className="font-bold text-[#111827] tracking-[-0.02em]">Mini OS Kernel</span>
        </div>

        <span className="text-black/15">|</span>

        <div className="flex items-center gap-1">
          <Cpu className="w-3.5 h-3.5 text-[#0145F2]" />
          <span className="font-bold text-[#0F172A]">{metrics.cpu.toFixed(0)}%</span>
          <span className="text-[#475569] font-subheading">CPU</span>
        </div>

        <span className="text-black/15">|</span>

        <div className="flex items-center gap-1">
          <Layers className="w-3.5 h-3.5 text-[#0EA5E9]" />
          <span className="text-[#8E929B]">Tabs</span>
          <span className="font-bold text-[#111827]">{metrics.semaphore}</span>
        </div>

        <span className="text-black/15">|</span>

        <div className="flex items-center gap-1">
          {isMutexLocked ? (
            <Lock className="w-3.5 h-3.5 text-amber-500" />
          ) : (
            <Unlock className="w-3.5 h-3.5 text-emerald-500" />
          )}
          <span className={isMutexLocked ? 'text-amber-600 font-bold' : 'text-[#059669] font-semibold'}>
            {metrics.mutex}
          </span>
        </div>

        <span className="text-black/15">|</span>

        <div className="text-[#8E929B] font-mono text-[11px]">
          PIDs <span className="text-[#111827] font-semibold">{pidString}</span>
        </div>

        {isExpanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-[#8E929B] group-hover:text-[#111827]" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[#8E929B] group-hover:text-[#111827]" />
        )}
      </button>

      {isExpanded && (
        <div className="mt-2.5 w-80 rounded-[26px] squircle-card p-4 text-xs text-[#6B7280] animate-fade-in-up">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-black/[0.06]">
            <span className="font-display font-semibold text-[#0F172A] tracking-[-0.02em] flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-[#0145F2]" />
              Hardware Governance
            </span>
            <span className="px-2 py-0.5 rounded-full mesh-gradient-cta text-white text-[10px] font-semibold">
              OLLAMA 11434
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-[#8E929B] font-medium">System-1 Router</span>
              <span className="text-[#111827] font-bold">tev1:4b (sub-50ms)</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-[#64748B] font-subheading">System-2 Generative</span>
              <span className="text-[#0145F2] font-mono">qwen2.5-coder:7b</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-[#8E929B] font-medium">RAM Footprint</span>
              <span className="text-[#059669] font-semibold">~2.7 GB warm in RAM</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-[#8E929B] font-medium">CPU Mutex Lock</span>
              <span className={isMutexLocked ? 'text-amber-600 font-bold' : 'text-[#059669] font-semibold'}>
                {metrics.mutex} {metrics.mutex_waiters > 0 && `(${metrics.mutex_waiters} waiting)`}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-[#8E929B] font-medium">Tab Semaphore</span>
              <span className="text-[#111827] font-bold">{metrics.semaphore} (LRU Eviction)</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-[#8E929B] font-medium">Sentinel Daemon</span>
              <span className="text-[#059669] font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                Anti-Ostrich (&gt;3.0s)
              </span>
            </div>

            <div className="pt-2.5 border-t border-black/[0.06] text-[10.5px] text-[#8E929B] leading-relaxed">
              Target Hardware: Intel Core CPU, 8-16 GB RAM, zero GPU required. Single-socket local inference.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

