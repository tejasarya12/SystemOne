'use client'

import React, { useState, useCallback, useDeferredValue, useEffect } from "react";
import dynamic from 'next/dynamic';
import { parseMermaid } from "./lib/parseMermaid";
import type { MermaidData, ActiveTestCaseIndex } from "./components/types";
import { WelcomeDialog } from "./components/WelcomeDialog";

// Dynamic imports for client-side components
const ExcalidrawWrapper = dynamic(() => import("./components/ExcalidrawWrapper"), { ssr: false });

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export default function Home() {
  const [mermaidData, setMermaidData] = useState<MermaidData>({
    definition: "",
    error: null,
    output: null,
  });
  const [showWelcomeDialog, setShowWelcomeDialog] = useState(false);
  const [initialChatMessages, setInitialChatMessages] = useState<ChatMessage[]>([]);
  const [showAIPanel, setShowAIPanel] = useState(false);
  const deferredMermaidData = useDeferredValue(mermaidData);

  // Show welcome dialog on first load
  useEffect(() => {
    const hasSeenWelcome = localStorage.getItem('turify-has-seen-welcome');
    if (!hasSeenWelcome) {
      setShowWelcomeDialog(true);
    }
  }, []);

  const handleOnChange = useCallback(
    async (
      definition: MermaidData["definition"],
      activeTestCaseIndex: ActiveTestCaseIndex
    ) => {
      try {
        const mermaid = await parseMermaid(definition);

        setMermaidData({
          definition,
          output: mermaid,
          error: null,
        });
      } catch (error) {
        setMermaidData({
          definition,
          output: null,
          error: String(error),
        });
      }
    },
    []
  );

  const handleWelcomeClose = () => {
    setShowWelcomeDialog(false);
    localStorage.setItem('turify-has-seen-welcome', 'true');
  };

  const handleContinueInAI = (messages: ChatMessage[]) => {
    setInitialChatMessages(messages);
  };

  const handleClearChat = () => {
    setInitialChatMessages([]);
  };

  return (
    <div className="h-screen w-screen overflow-hidden">
      {/* Welcome Dialog */}
      <WelcomeDialog
        isOpen={showWelcomeDialog}
        onClose={handleWelcomeClose}
        onChange={handleOnChange}
        onContinueInAI={handleContinueInAI}
        onShowAIPanel={() => setShowAIPanel(true)}
        onClearChat={handleClearChat}
      />

      {/* Full Screen Canvas */}
              <ExcalidrawWrapper
          mermaidDefinition={deferredMermaidData.definition}
          mermaidOutput={deferredMermaidData.output}
          mermaidData={deferredMermaidData}
          onChange={handleOnChange}
          initialChatMessages={initialChatMessages}
          showAIPanel={showAIPanel}
          onCloseAIPanel={() => setShowAIPanel(false)}
        />
    </div>
  );
} 