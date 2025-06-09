import React, { useState, useCallback } from "react";
import { Dialog } from './ui/Dialog';
import { Button } from './ui/button';
import { ChatOpenAI } from "@langchain/openai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { SYSTEM_PROMPTS } from "../prompts";
import type { ActiveTestCaseIndex, MermaidData } from "./types";
import { Zap, MessageSquare, FileText, Lightbulb, ArrowRight, Sparkles } from 'lucide-react';

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface WelcomeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onChange: (
    definition: MermaidData["definition"],
    activeTestCaseIndex: ActiveTestCaseIndex
  ) => void;
  onContinueInAI: (messages: ChatMessage[]) => void;
  onShowAIPanel: () => void;
  onClearChat: () => void;
}

const DIAGRAM_TEMPLATES = [
  {
    id: "flowchart",
    title: "Flowchart",
    icon: "🔄",
    prompt: "Create a flowchart for user registration with email validation and confirmation"
  },
  {
    id: "sequence",
    title: "Sequence Diagram", 
    icon: "⚡",
    prompt: "Create a sequence diagram for user authentication with login and token validation"
  },
  {
    id: "class",
    title: "Class Diagram",
    icon: "🏗️",
    prompt: "Create a class diagram for an e-commerce system with User, Product, and Order classes"
  },
  {
    id: "architecture",
    title: "System Architecture",
    icon: "☁️",
    prompt: "Create a system architecture diagram with frontend, API, and database components"
  },
  {
    id: "process",
    title: "Business Process",
    icon: "📋",
    prompt: "Create a business process flowchart for order fulfillment workflow"
  },
  {
    id: "data",
    title: "Data Flow",
    icon: "🔄",
    prompt: "Create a data flow diagram showing information processing pipeline"
  }
];

export const WelcomeDialog: React.FC<WelcomeDialogProps> = ({
  isOpen,
  onClose,
  onChange,
  onContinueInAI,
  onShowAIPanel,
  onClearChat
}) => {
  const [inputText, setInputText] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  
  const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY || "";

  const handleTemplateSelect = (template: typeof DIAGRAM_TEMPLATES[0]) => {
    setInputText(template.prompt);
  };

  const generateFromDescription = useCallback(async (description: string, chartType: string = "auto") => {
    if (!description.trim()) return;
    
    if (!apiKey.trim()) {
      alert("OpenAI API key not found. Please add NEXT_PUBLIC_OPENAI_API_KEY to your .env file");
      return;
    }

    setIsGenerating(true);
    
    try {
      const model = new ChatOpenAI({
        apiKey: apiKey,
        model: "gpt-4",
        temperature: 0.3,
      });

      const chartTypeInstruction = chartType === "auto" 
        ? "Choose the most appropriate diagram type based on the description"
        : chartType === "cloud-architecture" 
        ? "Create a cloud architecture flowchart using left-to-right layout (flowchart LR)"
        : `Create a ${chartType} diagram`;

      const promptTemplate = SYSTEM_PROMPTS[chartType as keyof typeof SYSTEM_PROMPTS] || SYSTEM_PROMPTS.auto;
      const prompt = ChatPromptTemplate.fromTemplate(promptTemplate);
      const chain = prompt.pipe(model);
      
      const result = await chain.invoke({
        description,
        chartTypeInstruction,
      });

      const mermaidDefinition = result.content.toString().trim()
        .replace(/^```mermaid\n?/, '')
        .replace(/\n?```$/, '')
        .trim();

      // Create chat messages for AI Assistant
      const userMessage: ChatMessage = {
        role: "user",
        content: description,
        timestamp: new Date()
      };
      
      const assistantMessage: ChatMessage = {
        role: "assistant", 
        content: `I've created a ${chartType} diagram based on your request. The diagram shows: ${description}`,
        timestamp: new Date()
      };
      
      // Clear existing chat before starting new diagram
      onClearChat();
      
      // Update the main diagram
      onChange(mermaidDefinition, "genai");
      
      // Close welcome dialog and continue in AI Assistant
      onContinueInAI([userMessage, assistantMessage]);
      onShowAIPanel(); // Show the AI panel
      onClose();
      
    } catch (error) {
      console.error("Error generating diagram:", error);
      alert("Error generating diagram. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  }, [apiKey, onChange, onContinueInAI, onClose]);

  const handleGenerate = () => {
    if (!inputText.trim()) return;
    generateFromDescription(inputText);
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Welcome to Turify Diagrams"
      className="max-w-2xl"
    >
      <div className="p-6">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl mx-auto mb-3 flex items-center justify-center">
            <Sparkles size={24} className="text-white" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Create Your First Diagram</h2>
          <p className="text-gray-500 text-sm">
            Choose a template or describe what you need
          </p>
        </div>

        {/* Templates */}
        <div className="mb-5">
          <h3 className="text-sm font-medium text-gray-700 mb-2">Quick Templates</h3>
          <div className="grid grid-cols-3 gap-2">
            {DIAGRAM_TEMPLATES.map((template) => (
              <button
                key={template.id}
                onClick={() => handleTemplateSelect(template)}
                className="p-2 rounded-md border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-all text-center group"
              >
                <div className="text-sm mb-1">{template.icon}</div>
                <div className="text-xs font-medium text-gray-600 group-hover:text-primary-700 leading-tight">{template.title}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Input and Generate */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Describe your diagram
            </label>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="E.g., Create a flowchart for user registration with email validation..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-all resize-none"
              rows={3}
            />
          </div>
          
          <div className="flex gap-3">
            <Button
              onClick={handleGenerate}
              disabled={!inputText.trim() || isGenerating}
              className="flex-1 bg-primary hover:bg-primary-600 disabled:bg-gray-300 text-white py-2 text-sm font-medium rounded-lg transition-all"
            >
              {isGenerating ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Generating...
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <Zap size={16} />
                  Generate Diagram
                </div>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={onClose}
              className="px-4 py-2 text-sm"
            >
              Skip
            </Button>
          </div>
        </div>

        {isGenerating && (
          <div className="mt-4 p-3 bg-primary-50 rounded-lg">
            <div className="flex items-center gap-2 text-sm text-primary-700">
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
              Creating your diagram... This will open in the AI Assistant when ready.
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}; 