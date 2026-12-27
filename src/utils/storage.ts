import type {
  AgentPreset,
  AppState,
  ChatThread,
  Workspace,
} from "../types/chat";

const STORAGE_KEY = "neon_codex_state_v1";

export function createId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createThread(name = "Thread"): ChatThread {
  const now = Date.now();
  return {
    id: createId("thr"),
    name,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export const DEFAULT_AGENTS: AgentPreset[] = [
  {
    id: "agent_coder",
    name: "Code Assistant",
    handle: "coder",
    description: "Clean code, refactoring, and full-stack problem solving",
    prompt:
      "Focus on writing clean, idiomatic, production-ready code. Highlight edge cases briefly and avoid unnecessary theory.",
  },
  {
    id: "agent_debugger",
    name: "Bug Fixer",
    handle: "debug",
    description: "Trace root causes and fix broken code fast",
    prompt:
      "Diagnose the root cause concisely, explain why the bug happens in 1-3 lines, and provide the exact corrected code.",
  },
  {
    id: "agent_planner",
    name: "Daily Planner",
    handle: "planner",
    description: "Schedules, task breakdowns, emails, and everyday routines",
    prompt:
      "Act as a practical daily organizer. Turn messy thoughts into clear priorities, checklists, concise emails, or realistic time-blocked plans.",
  },
];

export function createDefaultState(): AppState {
  const now = Date.now();
  const ws1Id = "ws_main";
  const ws2Id = "ws_coding";
  const ws3Id = "ws_chatbot";
  const defaultThread: ChatThread = {
    id: "thr_default",
    name: "default",
    messages: [],
    createdAt: now - 1000 * 60 * 5,
    updatedAt: now - 1000 * 60 * 5,
  };
  const activeThread: ChatThread = {
    id: "thr_thread",
    name: "Thread",
    messages: [],
    createdAt: now,
    updatedAt: now,
  };

  const workspaces: Workspace[] = [
    {
      id: ws1Id,
      name: "My Workspace",
      systemPrompt: "",
      activeAgentId: null,
      documents: [],
      threads: [
        {
          id: "thr_ws1_default",
          name: "default",
          messages: [],
          createdAt: now - 1000 * 60 * 10,
          updatedAt: now - 1000 * 60 * 10,
        },
      ],
      createdAt: now - 1000 * 60 * 60,
      updatedAt: now - 1000 * 60 * 10,
    },
    {
      id: ws2Id,
      name: "coding",
      systemPrompt:
        "Prioritize clean, runnable code examples, concise debugging explanations, and modern best practices.",
      activeAgentId: "agent_coder",
      documents: [],
      threads: [
        {
          id: "thr_ws2_default",
          name: "default",
          messages: [],
          createdAt: now - 1000 * 60 * 30,
          updatedAt: now - 1000 * 60 * 30,
        },
      ],
      createdAt: now - 1000 * 60 * 45,
      updatedAt: now - 1000 * 60 * 30,
    },
    {
      id: ws3Id,
      name: "chatbot",
      systemPrompt: "",
      activeAgentId: null,
      documents: [],
      threads: [defaultThread, activeThread],
      createdAt: now - 1000 * 60 * 15,
      updatedAt: now,
    },
  ];

  return {
    workspaces,
    activeWorkspaceId: ws3Id,
    activeThreadId: activeThread.id,
    agents: DEFAULT_AGENTS,
    settings: {
      language: "auto",
      responseStyle: "balanced",
    },
  };
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.workspaces) || parsed.workspaces.length === 0) {
      return createDefaultState();
    }
    const workspaces = parsed.workspaces.filter(
      (ws): ws is Workspace =>
        Boolean(ws) &&
        typeof ws.id === "string" &&
        typeof ws.name === "string" &&
        Array.isArray(ws.threads)
    );
    if (workspaces.length === 0) return createDefaultState();

    // Ensure every workspace has at least one thread
    const normalizedWorkspaces = workspaces.map((ws) => ({
      ...ws,
      systemPrompt: typeof ws.systemPrompt === "string" ? ws.systemPrompt : "",
      activeAgentId: typeof ws.activeAgentId === "string" ? ws.activeAgentId : null,
      documents: Array.isArray(ws.documents) ? ws.documents : [],
      threads: ws.threads.length > 0 ? ws.threads : [createThread("default")],
    }));

    const activeWorkspace =
      normalizedWorkspaces.find((w) => w.id === parsed.activeWorkspaceId) ??
      normalizedWorkspaces[0];
    const activeThread =
      activeWorkspace.threads.find((t) => t.id === parsed.activeThreadId) ??
      activeWorkspace.threads[0];

    return {
      workspaces: normalizedWorkspaces,
      activeWorkspaceId: activeWorkspace.id,
      activeThreadId: activeThread.id,
      agents:
        Array.isArray(parsed.agents) && parsed.agents.length > 0
          ? parsed.agents
          : DEFAULT_AGENTS,
      settings: {
        language: parsed.settings?.language ?? "auto",
        responseStyle: parsed.settings?.responseStyle ?? "balanced",
      },
    };
  } catch {
    return createDefaultState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearAppState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function deriveThreadTitle(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "Thread";
  return clean.length > 26 ? `${clean.slice(0, 26)}…` : clean;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
