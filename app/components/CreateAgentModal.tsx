'use client'

import React, { useState } from 'react';
import { X, Bot, Sparkles, Check, Plus } from 'lucide-react';
import { SkillData } from '../hooks/useSystemOneSocket';

interface CreateAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableSkills: SkillData[];
  onCreateSkill?: (name: string, content: string) => void;
  onCreateAgent: (
    name: string,
    role: string,
    model: string,
    skills: string[],
    colorTheme: string,
    customSkill?: { name: string; content: string }
  ) => void;
}

export const CreateAgentModal: React.FC<CreateAgentModalProps> = ({
  isOpen,
  onClose,
  availableSkills,
  onCreateSkill,
  onCreateAgent,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [model, setModel] = useState('qwen2.5-coder:7b');
  const [selectedSkills, setSelectedSkills] = useState<string[]>(['c-code-repair']);
  const [colorTheme, setColorTheme] = useState('emerald');
  const [showCustomSkillForm, setShowCustomSkillForm] = useState(false);
  const [customSkillName, setCustomSkillName] = useState('');
  const [customSkillContent, setCustomSkillContent] = useState('');
  const [savedSkillBanner, setSavedSkillBanner] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const pendingCustomSkill =
      showCustomSkillForm && customSkillName.trim() && customSkillContent.trim()
        ? { name: customSkillName.trim(), content: customSkillContent.trim() }
        : undefined;
    onCreateAgent(
      name,
      role || 'Specialized Assistant',
      model,
      selectedSkills,
      colorTheme,
      pendingCustomSkill
    );
    setName('');
    setRole('');
    setCustomSkillName('');
    setCustomSkillContent('');
    setShowCustomSkillForm(false);
    onClose();
  };

  const handleSaveCustomSkill = () => {
    if (!customSkillName.trim() || !customSkillContent.trim() || !onCreateSkill) return;
    onCreateSkill(customSkillName.trim(), customSkillContent.trim());
    setSavedSkillBanner(true);
    setCustomSkillName('');
    setCustomSkillContent('');
    setShowCustomSkillForm(false);
    setTimeout(() => setSavedSkillBanner(false), 2500);
  };

  const toggleSkill = (skillId: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/25 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto hover-scrollbar rounded-[30px] squircle-card p-6 text-[#111827]">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full bg-[#F2F3F6] text-[#6B7280] hover:text-[#111827] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="flex items-center justify-center w-10 h-10 rounded-[14px] mesh-gradient-tile text-white">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-[-0.025em] text-[#111827]">Create New Agent</h2>
            <p className="text-xs text-[#6B7280]">Instantiate a canvas-native worker and attach skills</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-sans">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-[0.06em] text-[#8E929B] mb-1.5">Agent Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Security Auditor, API Spec Architect"
              className="w-full px-3.5 py-2.5 rounded-[16px] bg-white border border-black/10 focus:border-[#0145F2] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-[0.06em] text-[#8E929B] mb-1.5">Role / Responsibility</label>
            <textarea
              rows={2}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="What does this agent do? (e.g. Scans for security vulnerabilities)"
              className="w-full px-3.5 py-2.5 rounded-[16px] bg-white border border-black/10 focus:border-[#0145F2] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[0.06em] text-[#8E929B] mb-1.5">Local Ollama Model</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full px-3 py-2.5 rounded-[16px] bg-white border border-black/10 text-[#111827] focus:outline-none"
              >
                <option value="qwen2.5-coder:7b">qwen2.5-coder:7b (System-2)</option>
                <option value="tev1:4b">tev1:4b (System-1)</option>
                <option value="tev1:0.8b">tev1:0.8b (Ultra-Fast)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[0.06em] text-[#8E929B] mb-1.5">Visual Theme</label>
              <select
                value={colorTheme}
                onChange={(e) => setColorTheme(e.target.value)}
                className="w-full px-3 py-2.5 rounded-[16px] bg-white border border-black/10 text-[#111827] focus:outline-none"
              >
                <option value="emerald">Emerald Green</option>
                <option value="cyan">Cyan Blue</option>
                <option value="amber">Amber Peach</option>
                <option value="rose">Coral Rose</option>
                <option value="purple">Periwinkle</option>
              </select>
            </div>
          </div>

          {/* Attach or Create Custom Skills */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#8E929B]">
                Attach Agent Skills
              </label>
              <button
                type="button"
                onClick={() => setShowCustomSkillForm((v) => !v)}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E5EEFF] hover:bg-[#E7E9FF] text-[10px] font-bold text-[#0145F2] transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{showCustomSkillForm ? 'Hide Custom Skill' : 'Create Custom Skill'}</span>
              </button>
            </div>

            {savedSkillBanner && (
              <div className="mb-2 px-3 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-semibold text-[#047857]">
                ✓ Custom skill saved &amp; added to list!
              </div>
            )}

            {showCustomSkillForm && (
              <div className="mb-3 p-3 rounded-[18px] bg-[#E5EEFF]/80 border border-[#0145F2]/25 space-y-2">
                <input
                  type="text"
                  value={customSkillName}
                  onChange={(e) => setCustomSkillName(e.target.value)}
                  placeholder="Custom Skill Name (e.g. API Security Reviewer)"
                  className="w-full px-3 py-2 rounded-[12px] bg-white border border-black/10 focus:border-[#0145F2] text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
                <textarea
                  rows={3}
                  value={customSkillContent}
                  onChange={(e) => setCustomSkillContent(e.target.value)}
                  placeholder="Paste skill content, markdown instructions, or numbered steps..."
                  className="w-full px-3 py-2 rounded-[12px] bg-white border border-black/10 focus:border-[#0145F2] text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none resize-y font-mono"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#6B7280]">
                    Auto-attaches on create, or save now:
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveCustomSkill}
                    disabled={!customSkillName.trim() || !customSkillContent.trim()}
                    className="px-3 py-1 rounded-full mesh-gradient-cta text-white text-[10.5px] font-bold disabled:opacity-45 cursor-pointer"
                  >
                    Save Custom Skill
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5 max-h-36 overflow-y-auto hover-scrollbar pr-1">
              {availableSkills.map((sk) => {
                const isSelected = selectedSkills.includes(sk.skill_id);
                return (
                  <div
                    key={sk.skill_id}
                    onClick={() => toggleSkill(sk.skill_id)}
                    className={`flex items-start justify-between p-2.5 rounded-[16px] border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#E5EEFF] border-[#0145F2]/60 text-[#111827]'
                        : 'bg-white/80 border-black/[0.06] text-[#6B7280] hover:border-black/15'
                    }`}
                  >
                    <div className="flex-1 pr-2">
                      <div className="font-bold text-xs text-[#111827]">{sk.name}</div>
                      <div className="text-[10.5px] text-[#6B7280] line-clamp-1">{sk.description}</div>
                      <div className="text-[9.5px] text-[#0145F2] font-semibold mt-0.5">{sk.steps.length} sequential steps</div>
                    </div>
                    <div
                      className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected ? 'mesh-gradient-cta border-transparent text-white' : 'border-black/20'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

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
              <Plus className="w-4 h-4" />
              <span>Instantiate Agent</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
