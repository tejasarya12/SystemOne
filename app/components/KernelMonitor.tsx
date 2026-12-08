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
        className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-slate-950/85 hover:bg-slate-900/95 border border-slate-700/60 text-slate-200 text-xs font-mono shadow-xl backdrop-blur-md transition-all duration-200 hover:border-slate-500/80 group"
      >
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`} />
          <span className="font-semibold text-slate-100 tracking-tight">Mini OS Kernel</span>
        </div>

        <span className="text-slate-600">|</span>

        <div className="flex items-center gap-1 text-slate-300">
          <Cpu className="w-3.5 h-3.5 text-indigo-400" />
          <span>CPU: {metrics.cpu.toFixed(0)}%</span>
        </div>

        <span className="text-slate-600">|</span>

        <div className="flex items-center gap-1 text-slate-300">
          <Layers className="w-3.5 h-3.5 text-cyan-400" />
          <span>Tab Sem: <span className="text-cyan-300 font-semibold">{metrics.semaphore}</span></span>
        </div>

        <span className="text-slate-600">|</span>

        <div className="flex items-center gap-1">
          {isMutexLocked ? (
            <Lock className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Unlock className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span className={isMutexLocked ? 'text-amber-400 font-bold' : 'text-emerald-400 font-medium'}>
            Mutex: {metrics.mutex}
          </span>
        </div>

        <span className="text-slate-600">|</span>

        <div className="text-slate-400">
          <span>PIDs: {pidString}</span>
        </div>

        {isExpanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-200" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-200" />
        )}
      </button>

      {isExpanded && (
        <div className="mt-2 w-80 rounded-2xl bg-slate-950/95 border border-slate-800 p-4 shadow-2xl backdrop-blur-xl text-xs font-mono text-slate-300 animate-fade-in-up">
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
            <span className="font-semibold text-slate-100 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-purple-400" />
              Hardware Governance Spec
            </span>
            <span className="px-1.5 py-0.5 rounded bg-purple-950/80 text-purple-300 border border-purple-800 text-[10px]">
              OLLAMA 11434
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">System-1 Router:</span>
              <span className="text-purple-300 font-semibold">tev1:4b (sub-50ms)</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-400">System-2 Generative:</span>
              <span className="text-indigo-300 font-semibold">qwen2.5-coder:7b</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-400">RAM Footprint:</span>
              <span className="text-emerald-400">~2.7 GB warm in RAM (Max: 2)</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-400">CPU Mutex Lock:</span>
              <span className={isMutexLocked ? 'text-amber-400 font-bold' : 'text-emerald-400'}>
                {metrics.mutex} {metrics.mutex_waiters > 0 && `(${metrics.mutex_waiters} waiting)`}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-400">Tab Semaphore:</span>
              <span className="text-cyan-300 font-semibold">{metrics.semaphore} (LRU Eviction)</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-400">Sentinel Daemon:</span>
              <span className="text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Anti-Ostrich (&gt;3.0s)
              </span>
            </div>

            <div className="pt-2 border-t border-slate-800/80 text-[10px] text-slate-400 leading-relaxed">
              Target Hardware: Intel Core CPU, 8-16 GB RAM, zero GPU required. Multi-Model single-socket inference.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

