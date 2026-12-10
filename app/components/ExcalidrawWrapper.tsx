'use client'

import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { Excalidraw, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { graphToExcalidraw } from "../lib/graphToExcalidraw";
import { parseMermaid } from "../lib/parseMermaid";
import { DEFAULT_FONT_SIZE } from "../lib/constants";
import { loadSettingsFromStorage, forceApplySettings } from "../lib/settingsUtils";
import type { MermaidData, ActiveTestCaseIndex } from "./types";
import CustomToolbar from "./CustomToolbar";
import { ShapeInserter } from "./shapes";
import { CommandDock } from "./CommandDock";
import { KernelMonitor } from "./KernelMonitor";
import { AgentCursor } from "./AgentCursor";
import { CodeFixOverlay } from "./CodeFixOverlay";
import { AgentHierarchyOverlay } from "./AgentHierarchyOverlay";
import { CreateAgentModal } from "./CreateAgentModal";
import { MCPDrawer } from "./MCPDrawer";
import { CalendarEventModal } from "./CalendarEventModal";
import { MeetingLaunchPrompt } from "./MeetingLaunchPrompt";
import { useSystemOneSocket } from "../hooks/useSystemOneSocket";
import {
  createTimelineCardElements,
  updateCalendarCardInElements,
  createCCodeCardElements,
  updateCCodeCardInElements,
  createNativeShapeElements,
} from "../lib/spatialElements";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface ExcalidrawWrapperProps {
  mermaidDefinition: MermaidData["definition"];
  mermaidOutput: MermaidData["output"];
  mermaidData: MermaidData;
  onChange: (
    definition: MermaidData["definition"],
    activeTestCaseIndex: ActiveTestCaseIndex
  ) => void;
  initialChatMessages?: ChatMessage[];
  showAIPanel?: boolean;
  onCloseAIPanel?: () => void;
}

const DEFAULT_BUGGY_C_CODE = `int main() {
    char *buf = malloc(100)
    return 0;
}`;

const ExcalidrawWrapper = ({
  mermaidDefinition,
  mermaidOutput,
  mermaidData,
  onChange,
  initialChatMessages = [],
  showAIPanel = false,
  onCloseAIPanel,
}: ExcalidrawWrapperProps) => {
  const [excalidrawAPI, setExcalidrawAPI] = useState<any | null>(null);
  const [shapeInserter, setShapeInserter] = useState<ShapeInserter | null>(null);
  const [savedSettings, setSavedSettings] = useState(() => loadSettingsFromStorage());
  const [isSceneInitialized, setIsSceneInitialized] = useState(false);
  const sceneInitializedRef = useRef(false);
  const lastViewportRef = useRef({ zoom: 0.85, scrollX: 0, scrollY: 0 });
  const lastSelectedIdsRef = useRef<string>('');
  const lastCodeTextRef = useRef<string>(DEFAULT_BUGGY_C_CODE);
  const [liveCodeText, setLiveCodeText] = useState<string>(DEFAULT_BUGGY_C_CODE);
  const lintTimerRef = useRef<NodeJS.Timeout | null>(null);
  const cursorHideTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [viewportState, setViewportState] = useState({ zoom: 0.85, scrollX: 0, scrollY: 0 });
  const cCardCoordsRef = useRef({ x: 60, y: 475, width: 576, height: 235 });
  const [cCardCoords, setCCardCoords] = useState({ x: 60, y: 475, width: 576, height: 235 });
  const [isCodeCardPresent, setIsCodeCardPresent] = useState(true);
  const drawTargetsRef = useRef<Record<string, { x: number; y: number }>>({});
  const completedDiagramsRef = useRef<Set<string>>(new Set());
  const [selectedElements, setSelectedElements] = useState<any[]>([]);
  const [isFixingCode, setIsFixingCode] = useState(false);
  const [isCreateAgentOpen, setIsCreateAgentOpen] = useState(false);
  const [isMCPOpen, setIsMCPOpen] = useState(false);

  // Kernel WebSocket Bridge
  const {
    isConnected,
    status,
    setStatus,
    metrics,
    agentCursor,
    setAgentCursor,
    timelineEvents,
    setTimelineEvents,
    codeDiagnostics,
    agents,
    skills,
    mcpServers,
    lastMcpResult,
    calendarAuthStatus,
    lastCalendarEventAdded,
    setLastCalendarEventAdded,
    calendarCreatePrompt,
    setCalendarCreatePrompt,
    meetingLaunchPrompt,
    setMeetingLaunchPrompt,
    activeConnector,
    commandQueue,
    terminatedMessage,
    clearTerminatedMessage,
    createAgent,
    createCustomSkill,
    terminateAgent,
    cancelFixCode,
    attachSkill,
    callMCP,
    setGoogleOAuthToken,
    cancelQueuedTask,
    dismissMeetingPrompt,
    createCalendarEventMCP,
    cancelCalendarCreate,
    sendCommand,
    lintCode,
    fixCode,
    stageMeet,
    triggerSentinelTest,
    rollback,
    onDiagramGenerated,
    onDiagramPartial,
    onShapesGenerated,
    onShapeStepDrawn,
    onCodeFixed,
    onCodeFixStarted,
    onCodeFixStopped,
    onCodeGenerated,
    onTabStaged,
    onDeadlockResolved,
    onRollbackCompleted,
    onCalendarAutoOpen,
  } = useSystemOneSocket();

  const openGcalAppOnAddRef = useRef(true);
  const openedMeetingIdsRef = useRef<Set<string>>(new Set());

  const showCursorTemporarily = useCallback(
    (x: number, y: number, label: string, hideAfterMs: number = 1800) => {
      if (cursorHideTimerRef.current) clearTimeout(cursorHideTimerRef.current);
      setAgentCursor({ visible: true, x, y, label });
      if (hideAfterMs > 0) {
        cursorHideTimerRef.current = setTimeout(() => {
          setAgentCursor((prev) => ({ ...prev, visible: false }));
        }, hideAfterMs);
      }
    },
    [setAgentCursor]
  );

  // Initialize ShapeInserter & Settings
  useEffect(() => {
    if (excalidrawAPI) {
      setShapeInserter(new ShapeInserter(excalidrawAPI));
      setTimeout(() => {
        forceApplySettings(excalidrawAPI, savedSettings);
      }, 100);
    }
  }, [excalidrawAPI]);

  const defaultInitialElements = useMemo(() => {
    const cCodeElements = createCCodeCardElements(
      60,
      475,
      DEFAULT_BUGGY_C_CODE,
      "card_c_1",
      "⚠️ Defect: missing_include / missing_semicolon"
    );
    return [...cCodeElements];
  }, []);

  // Initial Scene Setup: Ensure scene has initial elements & trigger C lint once connected
  useEffect(() => {
    if (!excalidrawAPI) return;
    if (!sceneInitializedRef.current) {
      sceneInitializedRef.current = true;
      setIsSceneInitialized(true);
      setTimeout(() => {
        const existingElements = excalidrawAPI.getSceneElements() || [];
        if (existingElements.length === 0) {
          excalidrawAPI.updateScene({ elements: defaultInitialElements });
        }
      }, 250);
    }
    if (isConnected) {
      lintCode(lastCodeTextRef.current, "card_c_1");
    }
  }, [excalidrawAPI, isConnected, lintCode, defaultInitialElements]);

  // Sync timelineEvents from backend into canvas calendar cards (updates & newly attached MCP events)
  useEffect(() => {
    if (!excalidrawAPI || !isSceneInitialized || timelineEvents.length === 0) return;
    let elements = excalidrawAPI.getSceneElements() || [];
    let changed = false;
    const newlyAddedEls: any[] = [];
    let latestAddedEvt: any = null;
    timelineEvents.forEach((evt) => {
      const cardExists = elements.some((el: any) => el.id === `card_${evt.id}`);
      if (!cardExists) {
        const newCardEls = createTimelineCardElements([evt]);
        elements = [...elements, ...newCardEls];
        newlyAddedEls.push(...newCardEls);
        latestAddedEvt = evt;
        changed = true;
      } else if (evt.status === 'staged') {
        const badgeEl = elements.find((el: any) => el.id === `badge_${evt.id}`);
        if (badgeEl && badgeEl.text !== evt.badge) {
          elements = updateCalendarCardInElements(elements, evt.id, evt.badge, true);
          changed = true;
        }
      }
    });
    if (changed) {
      excalidrawAPI.updateScene({ elements });
      if (newlyAddedEls.length > 0 && latestAddedEvt) {
        excalidrawAPI.scrollToContent(newlyAddedEls, { fitToViewport: false, animate: true });
        showCursorTemporarily(
          latestAddedEvt.x || 60,
          latestAddedEvt.y || 760,
          `✦ Calendar Agent: Created '${latestAddedEvt.title}'`,
          1800
        );
      }
    }
  }, [excalidrawAPI, isSceneInitialized, timelineEvents, showCursorTemporarily]);

  // Hook up Kernel WebSocket Event Listeners
  useEffect(() => {
    const findBlankDrawingOrigin = (ignoreBatchId?: string): { x: number; y: number } => {
      const sceneEls = (excalidrawAPI?.getSceneElements() || []).filter(
        (el: any) =>
          !el.isDeleted &&
          (!ignoreBatchId || el.customData?.diagramStreamId !== ignoreBatchId)
      );
      const workspaceEls = sceneEls.filter((el: any) => {
        const id = String(el.id || '');
        const isStaticCard =
          id.startsWith('card_c_1') ||
          id.startsWith('header_card_c_1') ||
          id.startsWith('code_card_c_1') ||
          id.startsWith('card_evt_') ||
          id.startsWith('badge_evt_') ||
          id.startsWith('text_time_evt_') ||
          id.startsWith('title_evt_');
        return !isStaticCard && (el.y ?? 0) >= 430;
      });
      if (workspaceEls.length === 0) {
        return { x: 675, y: 475 };
      }
      let maxRight = 615;
      let maxBottom = 475;
      workspaceEls.forEach((el: any) => {
        const right = (el.x || 0) + Math.max(40, el.width || 80);
        const bottom = (el.y || 0) + Math.max(40, el.height || 60);
        if ((el.y || 0) < 920 && right > maxRight) {
          maxRight = right;
        }
        if (bottom > maxBottom) {
          maxBottom = bottom;
        }
      });
      const candidateX = Math.round(maxRight + 75);
      if (candidateX <= 2200) {
        return { x: Math.max(675, candidateX), y: 475 };
      }
      return { x: 675, y: Math.round(maxBottom + 80) };
    };

    const shiftDiagramElements = (skeletonElements: any[], targetX: number, targetY: number, diagramId?: string) => {
      let minX = Infinity;
      let minY = Infinity;
      skeletonElements.forEach((el: any) => {
        if (el.x < minX) minX = el.x;
        if (el.y < minY) minY = el.y;
      });
      const offsetX = targetX - (minX === Infinity ? 0 : minX);
      const offsetY = targetY - (minY === Infinity ? 0 : minY);
      const shiftedSkeletons = skeletonElements.map((el: any) => ({
        ...el,
        x: el.x + offsetX,
        y: el.y + offsetY,
      }));
      const converted = convertToExcalidrawElements(shiftedSkeletons);
      if (!diagramId) return converted;
      return converted.map((el: any) => ({
        ...el,
        customData: { ...(el.customData || {}), diagramStreamId: diagramId },
      }));
    };

    // 1a. Live Streaming Status Indicator (avoids double rendering onto canvas before final pass)
    onDiagramPartial((data: { diagramId?: string; step: number; target_coords?: { x: number; y: number } }) => {
      if (!excalidrawAPI) return;
      const origin = findBlankDrawingOrigin(data.diagramId);
      showCursorTemporarily(origin.x, origin.y, `✦ CEO Agent: Designing Part #${data.step}`, 0);
    });

    // 1. Text-to-Diagram Generation (Single fast crisp pass onto unoccupied blank space)
    onDiagramGenerated(async (data: { diagramId?: string; mermaid: string; summary: string; target_coords?: { x: number; y: number } }) => {
      if (!excalidrawAPI) return;
      const diagramId = data.diagramId || `diag_${Date.now()}`;
      if (completedDiagramsRef.current.has(diagramId)) return;
      completedDiagramsRef.current.add(diagramId);

      try {
        console.log("[SystemOne] Converting generated Mermaid to Excalidraw:", data.mermaid);
        const parsed = await parseMermaid(data.mermaid);
        const { elements: skeletonElements, files } = graphToExcalidraw(parsed, {
          fontSize: DEFAULT_FONT_SIZE,
        });

        if (!skeletonElements || skeletonElements.length === 0) {
          setStatus({ stage: 'error', message: '⚠ Diagram parser produced no elements' });
          return;
        }

        const blankOrigin = findBlankDrawingOrigin(diagramId);
        const targetX = blankOrigin.x;
        const targetY = blankOrigin.y;
        const converted = shiftDiagramElements(skeletonElements, targetX, targetY, diagramId);

        if (files && Object.keys(files).length > 0) {
          excalidrawAPI.addFiles(Object.values(files));
        }

        const baseElements = (excalidrawAPI.getSceneElements() || []).filter(
          (el: any) => el.customData?.diagramStreamId !== diagramId
        );

        // Single crisp part-by-part progressive draw at rapid speed (55ms per element group)
        const parts: any[][] = [];
        let cursorIdx = 0;
        while (cursorIdx < converted.length) {
          const el = converted[cursorIdx];
          const chunk = [el];
          const nextEl = converted[cursorIdx + 1];
          if (nextEl && nextEl.type === 'text' && nextEl.containerId === el.id) {
            chunk.push(nextEl);
            cursorIdx += 2;
          } else {
            cursorIdx += 1;
          }
          parts.push(chunk);
        }

        let drawn: any[] = [];
        for (let i = 0; i < parts.length; i++) {
          drawn = [...drawn, ...parts[i]];
          const isLast = i === parts.length - 1;
          excalidrawAPI.updateScene({
            elements: [...baseElements, ...drawn],
            commitToHistory: isLast,
          });
          if (i === 0 || isLast) {
            excalidrawAPI.scrollToContent(isLast ? converted : drawn, { fitToViewport: false, animate: true });
          }
          const focusEl = parts[i][0];
          showCursorTemporarily(
            focusEl?.x ?? targetX,
            focusEl?.y ?? targetY,
            isLast ? `✦ CEO Agent: ${data.summary}` : `✦ CEO Agent: Drawing part ${i + 1}/${parts.length}`,
            isLast ? 1800 : 0
          );
          if (!isLast) {
            await new Promise((resolve) => setTimeout(resolve, 55));
          }
        }
      } catch (e) {
        console.error("[SystemOne] Error rendering generated diagram:", e);
        setStatus({
          stage: 'error',
          message: `⚠ Mermaid render error: ${e instanceof Error ? e.message : String(e)}`,
        });
      }
    });

    // 1b. Native Geometric Shapes Generation (placed cleanly on unoccupied blank canvas space)
    onShapesGenerated((data: { shapes: any[]; summary: string; target_coords?: { x: number; y: number } }) => {
      if (!excalidrawAPI || !Array.isArray(data.shapes)) return;
      try {
        const { x: targetX, y: targetY } = findBlankDrawingOrigin();
        const shapeEls = createNativeShapeElements(data.shapes, targetX, targetY);
        const currentElements = excalidrawAPI.getSceneElements() || [];

        excalidrawAPI.updateScene({
          elements: [...currentElements, ...shapeEls],
          commitToHistory: true,
        });
        excalidrawAPI.scrollToContent(shapeEls, { fitToViewport: false, animate: true });

        showCursorTemporarily(targetX, targetY, `✦ CEO Agent: ${data.summary}`, 1800);
      } catch (e) {
        console.error("[SystemOne] Error rendering generated shapes:", e);
      }
    });

    // 1c. Progressive Element-by-Element Shape Drawing (Scene Analysis on blank space next to previous drawings)
    onShapeStepDrawn((data: {
      elements: any[];
      label: string;
      step_index: number;
      total_steps: number;
      is_final: boolean;
      summary: string;
      target_coords?: { x: number; y: number };
    }) => {
      if (!excalidrawAPI || !Array.isArray(data.elements)) return;
      try {
        const batchKey = `${data.summary}:${data.total_steps}`;
        if (data.step_index === 0 || !drawTargetsRef.current[batchKey]) {
          drawTargetsRef.current[batchKey] = findBlankDrawingOrigin();
        }
        const { x: targetX, y: targetY } = drawTargetsRef.current[batchKey];
        if (data.is_final) {
          delete drawTargetsRef.current[batchKey];
        }

        const stepEls = createNativeShapeElements(data.elements, targetX, targetY);
        const currentElements = excalidrawAPI.getSceneElements() || [];

        excalidrawAPI.updateScene({
          elements: [...currentElements, ...stepEls],
          commitToHistory: data.is_final,
        });

        if (data.step_index === 0 || data.is_final) {
          excalidrawAPI.scrollToContent(stepEls, { fitToViewport: false, animate: true });
        }

        const firstEl = data.elements[0] || {};
        showCursorTemporarily(
          targetX + (firstEl.x || 0),
          targetY + (firstEl.y || 0),
          data.is_final ? `✦ CEO Agent: ${data.summary}` : `✦ CEO Agent: ${data.label}`,
          data.is_final ? 1800 : 0
        );
      } catch (e) {
        console.error("[SystemOne] Error rendering step shape:", e);
      }
    });

    // 2. Browser Tab Staged (Calendar Event Pre-warmed)
    onTabStaged((data: any) => {
      if (!excalidrawAPI) return;
      const current = excalidrawAPI.getSceneElements() || [];
      const updated = updateCalendarCardInElements(current, data.eventId, data.badge, true);
      excalidrawAPI.updateScene({ elements: updated });

      showCursorTemporarily(60, 635, `✦ CEO Agent: Staged & Ready (PID: ${data.pid})`, 1800);
    });

    // 3. C Code Fixed (One-Click Repair)
    onCodeFixed((data: any) => {
      if (!excalidrawAPI) return;
      setIsFixingCode(false);
      const cardId = data.cardId || data.card_id || "card_c_1";
      const repairedCode = data.repairedCode || data.repaired_code;
      if (repairedCode === undefined || repairedCode === null) return;
      lastCodeTextRef.current = repairedCode;
      if (cardId === "card_c_1") {
        setLiveCodeText(repairedCode);
      }
      const current = excalidrawAPI.getSceneElements() || [];
      const updated = updateCCodeCardInElements(current, cardId, repairedCode, data.badge);
      const updatedCard = updated.find((el: any) => el.id === cardId);
      if (updatedCard && cardId === "card_c_1") {
        const nextCoords = {
          x: updatedCard.x,
          y: updatedCard.y,
          width: updatedCard.width,
          height: updatedCard.height,
        };
        cCardCoordsRef.current = nextCoords;
        setCCardCoords(nextCoords);
      }
      excalidrawAPI.updateScene({ elements: updated, commitToHistory: true });
      lintCode(repairedCode, cardId);

      showCursorTemporarily(updatedCard?.x || 60, updatedCard?.y || 475, `✦ CEO Agent: ${data.summary || data.badge}`, 1800);
    });

    onCodeFixStarted(() => {
      setIsFixingCode(true);
    });

    onCodeFixStopped(() => {
      setIsFixingCode(false);
    });

    // 3b. C Code Generated (Dedicated code-gen prompt)
    onCodeGenerated((data: {
      cardId: string;
      code: string;
      filename?: string;
      summary: string;
      coords?: { x: number; y: number };
    }) => {
      if (!excalidrawAPI || !data.code) return;
      const current = excalidrawAPI.getSceneElements() || [];
      const existingGenCount = current.filter(
        (el: any) =>
          typeof el.id === 'string' &&
          (el.id.startsWith('card_code_gen_') || el.id.startsWith('card_c_gen_')) &&
          el.type === 'rectangle'
      ).length;
      const targetX = data.coords?.x ?? 60;
      const targetY = data.coords?.y ?? (775 + existingGenCount * 320);
      const cardEls = createCCodeCardElements(
        targetX,
        targetY,
        data.code,
        data.cardId || `card_c_gen_${Date.now()}`,
        '✓ Generated',
        data.filename || 'program.c',
        true
      );
      excalidrawAPI.updateScene({
        elements: [...current, ...cardEls],
        commitToHistory: true,
      });
      excalidrawAPI.scrollToContent(cardEls, { fitToViewport: false, animate: true });
      showCursorTemporarily(targetX, targetY, `✦ CEO Agent: ${data.summary || 'C Code Ready'}`, 1800);
    });

    // 4. Anti-Ostrich Deadlock Sentinel Preemption
    onDeadlockResolved((data: any) => {
      if (!excalidrawAPI) return;
      const current = excalidrawAPI.getSceneElements() || [];
      const firstCalCard = current.find((el: any) => el.customData?.type === "calendar_card");
      if (firstCalCard?.customData?.eventId) {
        const updated = updateCalendarCardInElements(
          current,
          firstCalCard.customData.eventId,
          data.badge || "⏸️ Yielded to active task ➔ ▶️ Resumed",
          true
        );
        excalidrawAPI.updateScene({ elements: updated });
      }

      showCursorTemporarily(60, 635, "✦ CEO Agent: Deadlock Resolved (18ms)", 1800);
    });

    // 5. Action Journal Rollback
    onRollbackCompleted((data: any) => {
      if (!excalidrawAPI) return;
      const compensation = data.compensation || {};
      if (compensation.action === "restore_code" && compensation.original_code) {
        const current = excalidrawAPI.getSceneElements() || [];
        const cardId = compensation.card_id || "card_c_1";
        lastCodeTextRef.current = compensation.original_code;
        if (cardId === "card_c_1") {
          setLiveCodeText(compensation.original_code);
        }
        const reverted = updateCCodeCardInElements(current, cardId, compensation.original_code, "⚠️ Defect Detected", false);
        const revertedCard = reverted.find((el: any) => el.id === cardId);
        if (revertedCard && cardId === "card_c_1") {
          const nextCoords = {
            x: revertedCard.x,
            y: revertedCard.y,
            width: revertedCard.width,
            height: revertedCard.height,
          };
          cCardCoordsRef.current = nextCoords;
          setCCardCoords(nextCoords);
        }
        excalidrawAPI.updateScene({ elements: reverted, commitToHistory: true });
        lintCode(compensation.original_code, cardId);
      }
    });
  }, [
    excalidrawAPI,
    onDiagramGenerated,
    onDiagramPartial,
    onShapesGenerated,
    onShapeStepDrawn,
    onTabStaged,
    onCodeFixed,
    onCodeFixStarted,
    onCodeFixStopped,
    onCodeGenerated,
    onDeadlockResolved,
    onRollbackCompleted,
    showCursorTemporarily,
    lintCode,
  ]);

  // Open Google Calendar App template link when OAuth direct sync is not active
  useEffect(() => {
    if (!lastCalendarEventAdded) return;
    if (
      openGcalAppOnAddRef.current &&
      !lastCalendarEventAdded.oauth_connected &&
      lastCalendarEventAdded.google_calendar_url
    ) {
      window.open(lastCalendarEventAdded.google_calendar_url, '_blank', 'noopener,noreferrer');
    }
    setLastCalendarEventAdded(null);
  }, [lastCalendarEventAdded, setLastCalendarEventAdded]);

  // Handle Selection & Viewport state changes with equality thresholds
  const handleExcalidrawChange = useCallback((elements: readonly any[], appState: any) => {
    if (!appState) return;

    const zoom = appState.zoom?.value || 1;
    const scrollX = appState.scrollX || 0;
    const scrollY = appState.scrollY || 0;

    if (
      Math.abs(lastViewportRef.current.zoom - zoom) > 0.001 ||
      Math.abs(lastViewportRef.current.scrollX - scrollX) > 1 ||
      Math.abs(lastViewportRef.current.scrollY - scrollY) > 1
    ) {
      lastViewportRef.current = { zoom, scrollX, scrollY };
      setViewportState({ zoom, scrollX, scrollY });
    }

    const selectedKeys = Object.keys(appState.selectedElementIds || {})
      .filter((id) => appState.selectedElementIds[id])
      .sort()
      .join(',');

    if (selectedKeys !== lastSelectedIdsRef.current) {
      lastSelectedIdsRef.current = selectedKeys;
      if (selectedKeys.length > 0) {
        const idSet = new Set(selectedKeys.split(','));
        const selected = elements.filter((el) => idSet.has(el.id));
        setSelectedElements(selected);
      } else {
        setSelectedElements([]);
      }
    }

    // 300ms debounced non-intrusive C code linting on canvas text edits & deletion detection
    const cardEl = elements.find((el) => el.id === 'card_c_1' && !el.isDeleted);
    setIsCodeCardPresent((prev) => (prev === Boolean(cardEl) ? prev : Boolean(cardEl)));
    if (cardEl) {
      const prev = cCardCoordsRef.current;
      if (
        Math.abs(prev.x - cardEl.x) > 1 ||
        Math.abs(prev.y - cardEl.y) > 1 ||
        Math.abs(prev.width - cardEl.width) > 1 ||
        Math.abs(prev.height - cardEl.height) > 1
      ) {
        const nextCoords = { x: cardEl.x, y: cardEl.y, width: cardEl.width, height: cardEl.height };
        cCardCoordsRef.current = nextCoords;
        setCCardCoords(nextCoords);
      }
    }
    const codeEl = elements.find((el) => el.id === 'code_card_c_1' && !el.isDeleted);
    if (codeEl && typeof codeEl.text === 'string' && codeEl.text !== lastCodeTextRef.current) {
      lastCodeTextRef.current = codeEl.text;
      setLiveCodeText(codeEl.text);
      if (lintTimerRef.current) clearTimeout(lintTimerRef.current);
      const editedText = codeEl.text;
      lintTimerRef.current = setTimeout(() => {
        lintCode(editedText, 'card_c_1');
      }, 300);
    }
  }, [lintCode]);

  const handleExcalidrawAPIMount = useCallback((api: any) => {
    setExcalidrawAPI((prev: any) => (prev === api ? prev : api));
  }, []);

  const initialData = useMemo(() => {
    return {
      elements: defaultInitialElements,
      appState: {
        currentItemFontFamily: savedSettings.font === 'Virgil' ? 1 : savedSettings.font === 'Helvetica' ? 2 : 3,
        currentItemFontSize: savedSettings.fontSize,
        currentItemStrokeColor: savedSettings.strokeColor,
        currentItemBackgroundColor: savedSettings.backgroundColor,
        currentItemStrokeWidth: savedSettings.strokeWidth,
        currentItemOpacity: savedSettings.opacity,
        currentItemRoughness: savedSettings.roughness,
        currentItemFillStyle: "solid" as const,
        gridSize: savedSettings.gridMode ? 20 : null,
        zenModeEnabled: savedSettings.zenMode,
        viewBackgroundColor: savedSettings.viewBackgroundColor && savedSettings.viewBackgroundColor !== "#ffffff"
          ? savedSettings.viewBackgroundColor
          : "#F2EEE4",
        zoom: {
          value: (typeof window !== 'undefined' && window.innerWidth < 1680
            ? Math.max(0.68, Math.min(0.85, (window.innerWidth - 96) / 1460))
            : 0.85) as any,
        },
      },
    };
  }, [savedSettings, defaultInitialElements]);

  const uiOptions = useMemo(() => {
    return {
      canvasActions: {
        loadScene: false,
        export: false,
        saveToActiveFile: false,
        toggleTheme: false,
        clearCanvas: false,
      },
      tools: {
        image: true,
      },
    };
  }, []);

  const handleAddReferenceCodeBox = useCallback(() => {
    if (!excalidrawAPI) return;
    const filtered = (excalidrawAPI.getSceneElements() || []).filter(
      (el: any) =>
        el.id !== 'card_c_1' &&
        el.id !== 'header_card_c_1' &&
        el.id !== 'code_card_c_1'
    );
    const refEls = createCCodeCardElements(
      60,
      475,
      DEFAULT_BUGGY_C_CODE,
      'card_c_1',
      '⚠️ Defect: missing_include / missing_semicolon',
      'buffer_alloc.c',
      false
    );
    const cardRect = refEls.find((el: any) => el.id === 'card_c_1');
    if (cardRect) {
      const nextCoords = { x: cardRect.x, y: cardRect.y, width: cardRect.width, height: cardRect.height };
      cCardCoordsRef.current = nextCoords;
      setCCardCoords(nextCoords);
    }
    lastCodeTextRef.current = DEFAULT_BUGGY_C_CODE;
    setLiveCodeText(DEFAULT_BUGGY_C_CODE);
    setIsCodeCardPresent(true);
    excalidrawAPI.updateScene({
      elements: [...filtered, ...refEls],
      commitToHistory: true,
    });
    excalidrawAPI.scrollToContent(refEls, { fitToViewport: false, animate: true });
    lintCode(DEFAULT_BUGGY_C_CODE, 'card_c_1');
    showCursorTemporarily(60, 475, '✦ Code Fix Agent: Added Reference Yellow Box', 1600);
  }, [excalidrawAPI, lintCode, showCursorTemporarily]);

  const handleCodeTextChange = useCallback((newCode: string) => {
    setLiveCodeText(newCode);
    lastCodeTextRef.current = newCode;
    if (excalidrawAPI) {
      const current = excalidrawAPI.getSceneElements() || [];
      const updated = updateCCodeCardInElements(current, 'card_c_1', newCode, '✏️ Editing', false);
      excalidrawAPI.updateScene({ elements: updated, commitToHistory: false });
    }
    if (lintTimerRef.current) clearTimeout(lintTimerRef.current);
    lintTimerRef.current = setTimeout(() => {
      lintCode(newCode, 'card_c_1');
    }, 300);
  }, [excalidrawAPI, lintCode]);

  const handleDeleteReferenceCodeBox = useCallback(() => {
    if (!excalidrawAPI) return;
    const updated = (excalidrawAPI.getSceneElements() || []).map((el: any) =>
      el.id === 'card_c_1' || el.id === 'header_card_c_1' || el.id === 'code_card_c_1'
        ? { ...el, isDeleted: true }
        : el
    );
    excalidrawAPI.updateScene({ elements: updated, commitToHistory: true });
    setIsCodeCardPresent(false);
  }, [excalidrawAPI]);

  // One-Click Fix Code Handler (always uses exact edited/pasted user code)
  const handleFixCode = useCallback(() => {
    setIsFixingCode(true);
    setStatus({
      stage: 'executing',
      message: '⚙️ System-1 selecting error line -> System-2 + GitHub MCP repairing...',
    });
    const { x, y } = cCardCoordsRef.current;
    showCursorTemporarily(x, y, '✦ Code Fix Agent: Repairing via Sys-1 + Sys-2', 2400);
    const liveCode = lastCodeTextRef.current;
    fixCode(liveCode, 'card_c_1', codeDiagnostics['card_c_1']?.defect || 'auto', { x, y });
  }, [codeDiagnostics, fixCode, setStatus, showCursorTemporarily]);

  const handleConfirmOpenMeeting = useCallback(
    (evt: any) => {
      const evtId = evt?.id;
      if (evtId && openedMeetingIdsRef.current.has(evtId)) {
        setMeetingLaunchPrompt(null);
        return;
      }
      if (evtId) {
        openedMeetingIdsRef.current.add(evtId);
      }
      const targetUrl = evt?.meet_url || 'https://meet.google.com/abc-defg-hij';
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
      if (evtId) {
        stageMeet(evtId);
      }
      setMeetingLaunchPrompt(null);
      setStatus({
        stage: 'completed',
        message: `✓ Opened '${evt?.title || 'Meeting'}' link in a new browser tab`,
        pillColor: 'green',
      });
    },
    [stageMeet, setMeetingLaunchPrompt, setStatus]
  );

  useEffect(() => {
    onCalendarAutoOpen((data: any) => {
      if (data?.event) {
        handleConfirmOpenMeeting(data.event);
      }
    });
  }, [onCalendarAutoOpen, handleConfirmOpenMeeting]);

  const cCardDiagnostic = useMemo(() => {
    return codeDiagnostics['card_c_1'] || null;
  }, [codeDiagnostics]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F2EEE4]">
      {/* Top-Right Kernel Hardware Monitor HUD */}
      <KernelMonitor metrics={metrics} isConnected={isConnected} />

      {/* Spatial CEO Orchestrator & Worker Agents Canvas Hierarchy Overlay */}
      <AgentHierarchyOverlay
        agents={agents}
        activeConnector={activeConnector}
        zoom={viewportState.zoom}
        scrollX={viewportState.scrollX}
        scrollY={viewportState.scrollY}
        isCodeCardPresent={isCodeCardPresent}
        terminatedMessage={terminatedMessage}
        onClearTerminatedMessage={clearTerminatedMessage}
        onAddReferenceCodeBox={handleAddReferenceCodeBox}
        onTerminateAgent={terminateAgent}
        onOpenCreateAgent={() => setIsCreateAgentOpen(true)}
        onOpenMCPModal={() => setIsMCPOpen(true)}
      />

      {/* Dynamic Agent Creation Modal (+ button) */}
      <CreateAgentModal
        isOpen={isCreateAgentOpen}
        onClose={() => setIsCreateAgentOpen(false)}
        availableSkills={skills}
        onCreateSkill={createCustomSkill}
        onCreateAgent={createAgent}
      />

      {/* Model Context Protocol (MCP) & Claude Skills Drawer */}
      <MCPDrawer
        isOpen={isMCPOpen}
        onClose={() => setIsMCPOpen(false)}
        mcpServers={mcpServers}
        skills={skills}
        lastMcpResult={lastMcpResult}
        calendarAuthStatus={calendarAuthStatus}
        onSaveGoogleToken={setGoogleOAuthToken}
        onCallMCP={callMCP}
      />

      {/* Google Calendar MCP Event Creation Popup (prompts for Gmail ID) */}
      <CalendarEventModal
        isOpen={!!calendarCreatePrompt}
        suggestedTitle={calendarCreatePrompt?.suggestedTitle}
        oauthConnected={calendarAuthStatus.oauth_connected}
        fetchedEventsResult={lastMcpResult}
        onFetchEvents={(gmail) =>
          callMCP('google-calendar-mcp', 'fetch_calendar_events', {
            user_email: gmail,
            max_results: 5,
          })
        }
        onOpenMCP={() => {
          setCalendarCreatePrompt(null);
          setIsMCPOpen(true);
        }}
        onClose={() => {
          setCalendarCreatePrompt(null);
          cancelCalendarCreate();
        }}
        onSubmit={({ openInGoogleCalendarApp, ...payload }) => {
          openGcalAppOnAddRef.current = openInGoogleCalendarApp ?? !calendarAuthStatus.oauth_connected;
          createCalendarEventMCP(payload);
        }}
      />

      {/* T-60s Notify / T-30s Auto-Open Meeting Link Prompt */}
      <MeetingLaunchPrompt
        promptData={meetingLaunchPrompt}
        onConfirmOpen={handleConfirmOpenMeeting}
        onDismiss={() => {
          if (meetingLaunchPrompt?.event?.id) {
            dismissMeetingPrompt(meetingLaunchPrompt.event.id);
          }
          setMeetingLaunchPrompt(null);
        }}
      />

      {/* Floating Spatial Selectable C Code Editor & [⚡ Fix Code] Overlay */}
      {isCodeCardPresent && (
        <CodeFixOverlay
          diagnostic={cCardDiagnostic}
          codeText={liveCodeText}
          onCodeChange={handleCodeTextChange}
          onDeleteCard={handleDeleteReferenceCodeBox}
          coords={cCardCoords}
          zoom={viewportState.zoom}
          scrollX={viewportState.scrollX}
          scrollY={viewportState.scrollY}
          onFixCode={handleFixCode}
          onCancelFixCode={cancelFixCode}
          isFixing={isFixingCode}
        />
      )}

      {/* Live '✦ CEO Agent' Spatial Cursor Canvas Overlay */}
      <AgentCursor
        cursor={agentCursor}
        zoom={viewportState.zoom}
        scrollX={viewportState.scrollX}
        scrollY={viewportState.scrollY}
      />

      {/* Top Custom Toolbar */}
      <CustomToolbar
        excalidrawAPI={excalidrawAPI}
        onShapeSelect={(type) => shapeInserter?.insertShape(type)}
        mermaidData={mermaidData}
        onChange={onChange}
        initialChatMessages={initialChatMessages}
        showAIPanel={showAIPanel}
        onCloseAIPanel={onCloseAIPanel}
      />

      {/* Full-Screen Canvas */}
      <div className="h-full w-full">
        <Excalidraw
          initialData={initialData}
          UIOptions={uiOptions}
          onChange={handleExcalidrawChange}
          excalidrawAPI={handleExcalidrawAPIMount}
        />
      </div>

      {/* Miro Sidekick Bottom Floating Command Dock with Live Status Pill & Queue */}
      <CommandDock
        onSubmit={sendCommand}
        status={status}
        queueState={commandQueue}
        onCancelQueuedTask={cancelQueuedTask}
        selectedElements={selectedElements}
        activeCode={liveCodeText}
        onTriggerSentinel={triggerSentinelTest}
        onRollback={rollback}
        onStageMeeting={(eventId) => stageMeet(eventId)}
        onFixCode={handleFixCode}
        onOpenCreateAgent={() => setIsCreateAgentOpen(true)}
        onOpenMCP={() => setIsMCPOpen(true)}
      />
    </div>
  );
};

export default ExcalidrawWrapper;
