'use client'

import { useEffect, useRef, useState, useCallback } from 'react';

export interface KernelMetrics {
  cpu: number;
  semaphore: string;
  semaphore_used: number;
  semaphore_total: number;
  mutex: string;
  mutex_holder: string | null;
  mutex_waiters: number;
  pids: number[];
}

export interface StatusState {
  stage: 'routing' | 'executing' | 'completed' | 'error';
  message: string;
  pillColor?: string;
  latencyMs?: number;
}

export interface AgentCursorState {
  visible: boolean;
  x: number;
  y: number;
  label: string;
}

export interface TimelineEvent {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  start_time_display?: string;
  meet_url?: string;
  docs_url?: string;
  status: 'scheduled' | 'staged';
  badge: string;
  pid?: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CodeDiagnostic {
  cardId: string;
  defect: string;
  tag: string;
  message: string;
  has_defect: boolean;
  line?: number;
}

export interface AgentData {
  id: string;
  name: string;
  role: string;
  model: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color_theme: string;
  is_ceo: boolean;
  skills: string[];
  attached_skills?: Array<{
    skill_id: string;
    name: string;
    description: string;
    steps: string[];
  }>;
  status: 'idle' | 'decision' | 'buffering' | 'completed';
  last_status_message: string;
  active_skill_step?: string | null;
  last_output?: {
    summary: string;
    type?: string;
    details?: string;
    coords?: { x: number; y: number };
  } | null;
}

export interface SkillData {
  skill_id: string;
  name: string;
  description: string;
  version: string;
  tools: string[];
  steps: string[];
  instructions: string;
}

export interface MCPServerData {
  name: string;
  description: string;
  category: string;
  connected: boolean;
  tools_count: number;
}

export interface ActiveConnector {
  fromId: string;
  toId: string;
  active: boolean;
}

export interface QueuedTask {
  task_id: string;
  prompt: string;
  kind: string;
  status: 'queued' | 'running';
  enqueued_at?: number;
}

export interface CommandQueueState {
  active: QueuedTask | null;
  queued: QueuedTask[];
}

export function useSystemOneSocket(url: string = 'ws://localhost:8000/ws') {
  const [isConnected, setIsConnected] = useState(false);
  const [status, setStatus] = useState<StatusState | null>({
    stage: 'completed',
    message: '✓ System One Mini OS Kernel Ready',
    pillColor: 'green',
  });
  const [metrics, setMetrics] = useState<KernelMetrics>({
    cpu: 16.0,
    semaphore: '[1/3]',
    semaphore_used: 1,
    semaphore_total: 3,
    mutex: 'IDLE',
    mutex_holder: null,
    mutex_waiters: 0,
    pids: [101],
  });
  const [agentCursor, setAgentCursor] = useState<AgentCursorState>({
    visible: false,
    x: 400,
    y: 300,
    label: '✦ CEO Agent',
  });
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [codeDiagnostics, setCodeDiagnostics] = useState<Record<string, CodeDiagnostic>>({});
  const [agents, setAgents] = useState<AgentData[]>([]);
  const [skills, setSkills] = useState<SkillData[]>([]);
  const [mcpServers, setMcpServers] = useState<MCPServerData[]>([]);
  const [activeConnector, setActiveConnector] = useState<ActiveConnector | null>(null);
  const [lastMcpResult, setLastMcpResult] = useState<any>(null);
  const [calendarCreatePrompt, setCalendarCreatePrompt] = useState<{ suggestedTitle: string; rawPrompt: string } | null>(null);
  const [meetingLaunchPrompt, setMeetingLaunchPrompt] = useState<{ event: TimelineEvent; seconds_remaining: number; auto_open_in_seconds?: number } | null>(null);
  const [calendarAuthStatus, setCalendarAuthStatus] = useState<{ oauth_connected: boolean; official_mcp_endpoint?: string }>({
    oauth_connected: false,
  });
  const [lastCalendarEventAdded, setLastCalendarEventAdded] = useState<any>(null);
  const [commandQueue, setCommandQueue] = useState<CommandQueueState>({ active: null, queued: [] });

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const cursorTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const diagramCallbacks = useRef<Array<(data: any) => void>>([]);
  const diagramPartialCallbacks = useRef<Array<(data: any) => void>>([]);
  const shapesCallbacks = useRef<Array<(data: any) => void>>([]);
  const shapeStepCallbacks = useRef<Array<(data: any) => void>>([]);
  const codeGenCallbacks = useRef<Array<(data: any) => void>>([]);
  const codeFixCallbacks = useRef<Array<(data: any) => void>>([]);
  const tabStagedCallbacks = useRef<Array<(data: any) => void>>([]);
  const deadlockCallbacks = useRef<Array<(data: any) => void>>([]);
  const rollbackCallbacks = useRef<Array<(data: any) => void>>([]);
  const calendarAutoOpenCallbacks = useRef<Array<(data: any) => void>>([]);

  const connect = useCallback(() => {
    try {
      const ws = new WebSocket(url);
      socketRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        console.log('[SystemOneSocket] Connected to Kernel at', url);
        ws.send(JSON.stringify({ type: 'ping' }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          switch (data.type) {
            case 'metrics':
              setMetrics({
                cpu: data.cpu ?? 16,
                semaphore: data.semaphore ?? '[1/3]',
                semaphore_used: data.semaphore_used ?? 1,
                semaphore_total: data.semaphore_total ?? 3,
                mutex: data.mutex ?? 'IDLE',
                mutex_holder: data.mutex_holder ?? null,
                mutex_waiters: data.mutex_waiters ?? 0,
                pids: data.pids ?? [101],
              });
              break;

            case 'status':
              setStatus({
                stage: data.stage || 'executing',
                message: data.message,
                pillColor: data.pillColor,
                latencyMs: data.latencyMs,
              });
              break;

            case 'cursor_move':
              if (data.target) {
                if (cursorTimeoutRef.current) clearTimeout(cursorTimeoutRef.current);
                setAgentCursor({
                  visible: true,
                  x: data.target.x,
                  y: data.target.y,
                  label: data.label || '✦ CEO Agent',
                });
                cursorTimeoutRef.current = setTimeout(() => {
                  setAgentCursor((prev) => ({ ...prev, visible: false }));
                }, 2800);
              }
              break;

            case 'timeline_rendered':
              if (Array.isArray(data.events)) {
                setTimelineEvents(data.events);
              }
              break;

            case 'tab_staged':
              setTimelineEvents((prev) =>
                prev.map((e) =>
                  e.id === data.eventId
                    ? { ...e, status: 'staged', badge: data.badge, pid: data.pid }
                    : e
                )
              );
              tabStagedCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'diagram_partial':
              diagramPartialCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'diagram_generated':
              diagramCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'shapes_generated':
              shapesCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'shape_step_drawn':
              shapeStepCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'calendar_create_prompt':
              setCalendarCreatePrompt({
                suggestedTitle: data.suggested_title || 'Team Meeting',
                rawPrompt: data.raw_prompt || '',
              });
              break;

            case 'calendar_prewarm_prompt':
              if (data.event) {
                setMeetingLaunchPrompt({
                  event: data.event,
                  seconds_remaining: data.seconds_remaining || 60,
                  auto_open_in_seconds:
                    typeof data.auto_open_in_seconds === 'number'
                      ? data.auto_open_in_seconds
                      : Math.max(0, (data.seconds_remaining || 60) - 30),
                });
              }
              break;

            case 'calendar_auto_open':
              calendarAutoOpenCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'calendar_auth_status':
              setCalendarAuthStatus({
                oauth_connected: !!data.oauth_connected,
                official_mcp_endpoint: data.official_mcp_endpoint,
              });
              break;

            case 'calendar_event_added':
              setLastCalendarEventAdded(data);
              break;

            case 'code_generated':
              codeGenCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'code_diagnostics':
              if (data.card_id || data.cardId) {
                const cId = data.card_id || data.cardId;
                setCodeDiagnostics((prev) => ({
                  ...prev,
                  [cId]: {
                    cardId: cId,
                    defect: data.defect,
                    tag: data.tag,
                    message: data.message,
                    has_defect: data.has_defect,
                    line: data.line,
                  },
                }));
              }
              break;

            case 'code_fixed':
              if (data.card_id || data.cardId) {
                const cId = data.card_id || data.cardId;
                setCodeDiagnostics((prev) => {
                  const copy = { ...prev };
                  delete copy[cId];
                  return copy;
                });
              }
              codeFixCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'deadlock_resolved':
              deadlockCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'rollback_completed':
              rollbackCallbacks.current.forEach((cb) => cb(data));
              break;

            case 'agents_list':
            case 'agent_hierarchy_update':
              if (Array.isArray(data.agents)) {
                setAgents(data.agents);
              }
              if (data.event === 'ceo_idle') {
                setActiveConnector(null);
                if (cursorTimeoutRef.current) clearTimeout(cursorTimeoutRef.current);
                setAgentCursor((prev) => ({ ...prev, visible: false }));
              }
              break;

            case 'agent_connector':
              setActiveConnector({
                fromId: data.from_id,
                toId: data.to_id,
                active: data.active,
              });
              break;

            case 'skills_list':
              if (Array.isArray(data.skills)) {
                setSkills(data.skills);
              }
              break;

            case 'mcp_servers_list':
              if (Array.isArray(data.servers)) {
                setMcpServers(data.servers);
              }
              break;

            case 'mcp_result':
              setLastMcpResult(data);
              break;

            case 'queue_updated':
              setCommandQueue({
                active: data.active || null,
                queued: Array.isArray(data.queued) ? data.queued : [],
              });
              break;

            default:
              break;
          }
        } catch (err) {
          console.error('[SystemOneSocket] Failed to parse message:', err);
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        console.warn('[SystemOneSocket] Connection lost. Retrying in 2s...');
        reconnectTimeoutRef.current = setTimeout(connect, 2000);
      };

      ws.onerror = (err) => {
        console.warn('[SystemOneSocket] Socket error:', err);
        ws.close();
      };
    } catch (e) {
      console.warn('[SystemOneSocket] Failed to create socket:', e);
      reconnectTimeoutRef.current = setTimeout(connect, 3000);
    }
  }, [url]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (socketRef.current) socketRef.current.close();
    };
  }, [connect]);

  const sendCommand = useCallback((prompt: string, selectedElements: any[] = []) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'command',
          prompt,
          selectedElements,
        })
      );
    } else {
      console.warn('[SystemOneSocket] Socket not open, triggering local preview handling');
      setStatus({
        stage: 'routing',
        message: '⟳ CEO Orchestrator: Analyzing intent via System-1 (15ms)...',
      });
      setTimeout(() => {
        setStatus({
          stage: 'completed',
          message: `✓ Processed command: ${prompt}`,
          pillColor: 'green',
        });
      }, 1000);
    }
  }, []);

  const lintCode = useCallback((code: string, cardId: string) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'lint_code',
          code,
          cardId,
        })
      );
    }
  }, []);

  const fixCode = useCallback(
    (code: string, cardId: string, defect: string = 'auto', coords?: { x: number; y: number }) => {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(
          JSON.stringify({
            type: 'fix_code',
            code,
            cardId,
            defect,
            coords,
          })
        );
      }
    },
    []
  );

  const stageMeet = useCallback((eventId: string) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'stage_meet',
          eventId,
        })
      );
    }
  }, []);

  const triggerSentinelTest = useCallback(() => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'sentinel_test',
        })
      );
    }
  }, []);

  const rollback = useCallback(() => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'rollback',
        })
      );
    }
  }, []);

  const createAgent = useCallback(
    (name: string, role: string, model: string = 'qwen2.5-coder:7b', skills: string[] = [], colorTheme: string = 'emerald') => {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(
          JSON.stringify({
            type: 'create_agent',
            name,
            role,
            model,
            skills,
            color_theme: colorTheme,
          })
        );
      }
    },
    []
  );

  const attachSkill = useCallback((agentId: string, skillId: string) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'attach_skill',
          agentId,
          skillId,
        })
      );
    }
  }, []);

  const callMCP = useCallback((connector: string, tool: string, args: Record<string, any>) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'mcp_call',
          connector,
          tool,
          arguments: args,
        })
      );
    }
  }, []);

  const createCalendarEventMCP = useCallback(
    (payload: { user_email: string; title: string; delay_seconds: number; start_time?: string; meet_url: string }) => {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.send(
          JSON.stringify({
            type: 'create_calendar_event_mcp',
            ...payload,
          })
        );
      }
    },
    []
  );

  const setGoogleOAuthToken = useCallback((token: string) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'set_google_oauth_token',
          token,
        })
      );
    }
  }, []);

  const cancelQueuedTask = useCallback((taskId: string) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'cancel_queued_task',
          taskId,
        })
      );
    }
  }, []);

  const dismissMeetingPrompt = useCallback((eventId: string) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'dismiss_meeting_prompt',
          eventId,
        })
      );
    }
  }, []);

  const onDiagramGenerated = useCallback((cb: (data: any) => void) => {
    diagramCallbacks.current = [cb];
  }, []);

  const onDiagramPartial = useCallback((cb: (data: any) => void) => {
    diagramPartialCallbacks.current = [cb];
  }, []);

  const onShapesGenerated = useCallback((cb: (data: any) => void) => {
    shapesCallbacks.current = [cb];
  }, []);

  const onShapeStepDrawn = useCallback((cb: (data: any) => void) => {
    shapeStepCallbacks.current = [cb];
  }, []);

  const onCodeGenerated = useCallback((cb: (data: any) => void) => {
    codeGenCallbacks.current = [cb];
  }, []);

  const onCodeFixed = useCallback((cb: (data: any) => void) => {
    codeFixCallbacks.current = [cb];
  }, []);

  const onTabStaged = useCallback((cb: (data: any) => void) => {
    tabStagedCallbacks.current = [cb];
  }, []);

  const onDeadlockResolved = useCallback((cb: (data: any) => void) => {
    deadlockCallbacks.current = [cb];
  }, []);

  const onRollbackCompleted = useCallback((cb: (data: any) => void) => {
    rollbackCallbacks.current = [cb];
  }, []);

  const onCalendarAutoOpen = useCallback((cb: (data: any) => void) => {
    calendarAutoOpenCallbacks.current = [cb];
  }, []);

  return {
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
    setAgents,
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
    createAgent,
    attachSkill,
    callMCP,
    createCalendarEventMCP,
    setGoogleOAuthToken,
    cancelQueuedTask,
    dismissMeetingPrompt,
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
    onCodeGenerated,
    onCodeFixed,
    onTabStaged,
    onDeadlockResolved,
    onRollbackCompleted,
    onCalendarAutoOpen,
  };
}

