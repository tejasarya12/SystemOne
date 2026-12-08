'use client'

import React, { useState } from 'react';
import { X, Bot, Sparkles, Check, Plus } from 'lucide-react';
import { SkillData } from '../hooks/useSystemOneSocket';

interface CreateAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableSkills: SkillData[];
  onCreateAgent: (name: string, role: string, model: string, skills: string[], colorTheme: string) => void;
}

export const CreateAgentModal: React.FC<CreateAgentModalProps> = ({
  isOpen,
  onClose,
  availableSkills,
  onCreateAgent,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [model, setModel] = useState('qwen2.5-coder:7b');
  const [selectedSkills, setSelectedSkills] = useState<string[]>(['c-code-repair']);
  const [colorTheme, setColorTheme] = useState('emerald');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateAgent(name, role || 'Specialized Assistant', model, selectedSkills, colorTheme);
    setName('');
    setRole('');
    onClose();
  };

  const toggleSkill = (skillId: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg rounded-3xl bg-slate-950 border border-slate-700/80 p-6 shadow-2xl text-white">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-purple-600/30 text-purple-400 border border-purple-500/40">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Create New Agent</h2>
            <p className="text-xs text-slate-400">Instantiate a canvas-native worker and attach Claude-style skills</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-sans">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Agent Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 🛡️ Security Auditor, 🚀 API Spec Architect"
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-purple-500 text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Role / Responsibility</label>
            <textarea
              rows={2}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="What does this agent do? (e.g. Scans for security vulnerabilities and validates memory buffers)"
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 focus:border-purple-500 text-white placeholder:text-slate-500 focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Local Ollama Model</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none"
              >
                <option value="qwen2.5-coder:7b">qwen2.5-coder:7b (System-2 Generative)</option>
                <option value="tev1:4b">tev1:4b (System-1 Decision Engine)</option>
                <option value="tev1:0.8b">tev1:0.8b (Ultra-Fast 15ms)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Visual Theme</label>
              <select
                value={colorTheme}
                onChange={(e) => setColorTheme(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none"
              >
                <option value="emerald">Emerald Green</option>
                <option value="cyan">Cyan Blue</option>
                <option value="amber">Amber Orange</option>
                <option value="rose">Rose Red</option>
                <option value="purple">Purple</option>
              </select>
            </div>
          </div>

          {/* Attach Claude-style Skills */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1.5 flex items-center justify-between">
              <span>Attach Agent Skills</span>
              <span className="text-[10px] text-purple-400 font-mono">Claude Skill Specification</span>
            </label>

            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {availableSkills.map((sk) => {
                const isSelected = selectedSkills.includes(sk.skill_id);
                return (
                  <div
                    key={sk.skill_id}
                    onClick={() => toggleSkill(sk.skill_id)}
                    className={`flex items-start justify-between p-2 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-purple-950/60 border-purple-500/80 text-white'
                        : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex-1 pr-2">
                      <div className="font-semibold text-xs text-slate-200">{sk.name}</div>
                      <div className="text-[10px] text-slate-400 line-clamp-1">{sk.description}</div>
                      <div className="text-[9px] text-purple-400 font-mono mt-0.5">{sk.steps.length} sequential steps</div>
                    </div>
                    <div
                      className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected ? 'bg-purple-600 border-purple-500 text-white' : 'border-slate-700'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                );
              })}
            </div>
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
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 font-semibold text-white shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Instantiate Agent</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
