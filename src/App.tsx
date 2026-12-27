import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Menu, PanelLeftOpen, Trash2 } from "lucide-react";
import type {
  AgentPreset,
  AppSettings,
  AppState,
  ChatMessage,
  WorkspaceDocument,
} from "./types/chat";
import {
  clearAppState,
  createDefaultState,
  createId,
  createThread,
  deriveThreadTitle,
  loadAppState,
  saveAppState,
} from "./utils/storage";
import { Sidebar } from "./components/Sidebar";
import { ChatInput } from "./components/ChatInput";
import { MessageBubble } from "./components/MessageBubble";
import { NeonCodexMark } from "./components/NeonCodexLogo";
import {
  AgentsModal,
  DocumentsModal,
  PromptsModal,
  SettingsModal,
  WorkspaceModal,
} from "./components/WorkspaceModals";

type ActiveModal =
  | { type: "none" }
  | { type: "agents" }
  | { type: "create-workspace" }
  | { type: "edit-workspace"; workspaceId: string }
  | { type: "documents"; workspaceId: string }
  | { type: "prompts" }
  | { type: "settings" };

const CLIENT_TIMEOUT_MS = 30000;

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(false);
  const [modal, setModal] = useState<ActiveModal>({ type: "none" });

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const activeWorkspace = useMemo(
    () =>
      state.workspaces.find((w) => w.id === state.activeWorkspaceId) ??
      state.workspaces[0],
    [state.workspaces, state.activeWorkspaceId]
  );

  const activeThread = useMemo(
    () =>
      activeWorkspace.threads.find((t) => t.id === state.activeThreadId) ??
      activeWorkspace.threads[0],
    [activeWorkspace, state.activeThreadId]
  );

  const activeAgent = useMemo(
    () =>
      state.agents.find((a) => a.id === activeWorkspace.activeAgentId) ?? null,
    [state.agents, activeWorkspace.activeAgentId]
  );

  const isEmptyThread = activeThread.messages.length === 0;

  useEffect(() => {
    if (!isEmptyThread) {
      messagesEndRef.current?.scrollIntoView({
        behavior: isLoading ? "auto" : "smooth",
        block: "end",
      });
    }
  }, [activeThread.messages.length, isEmptyThread, isLoading, streamingMsgId]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const updateThreadMessages = useCallback(
    (
      workspaceId: string,
      threadId: string,
      updater: (messages: ChatMessage[]) => ChatMessage[],
      renameTo?: string
    ) => {
      setState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((ws) => {
          if (ws.id !== workspaceId) return ws;
          return {
            ...ws,
            updatedAt: Date.now(),
            threads: ws.threads.map((t) => {
              if (t.id !== threadId) return t;
              return {
                ...t,
                name: renameTo ?? t.name,
                updatedAt: Date.now(),
                messages: updater(t.messages),
              };
            }),
          };
        }),
      }));
    },
    []
  );

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    setStreamingMsgId(null);
  }, []);

  const sendMessage = useCallback(
    async (rawText: string, baseHistory?: ChatMessage[]) => {
      const text = rawText.trim();
      if (!text || isLoading) return;

      const wsId = activeWorkspace.id;
      const thrId = activeThread.id;
      const history = baseHistory ?? activeThread.messages;

      const userMsg: ChatMessage = {
        id: createId("msg"),
        role: "user",
        content: text,
        createdAt: Date.now(),
      };
      const assistantMsg: ChatMessage = {
        id: createId("msg"),
        role: "assistant",
        content: "",
        createdAt: Date.now() + 1,
      };

      const shouldRename =
        history.length === 0 &&
        (activeThread.name === "Thread" || activeThread.name === "default");
      const newTitle = shouldRename ? deriveThreadTitle(text) : undefined;

      const nextMessages = [...history, userMsg, assistantMsg];
      updateThreadMessages(wsId, thrId, () => nextMessages, newTitle);
      setInputValue("");
      setIsLoading(true);
      setStreamingMsgId(assistantMsg.id);

      const controller = new AbortController();
      abortRef.current = controller;
      const timeoutId = window.setTimeout(() => {
        controller.abort();
      }, CLIENT_TIMEOUT_MS);

      let accumulated = "";
      let flushScheduled = false;
      const flushContent = () => {
        flushScheduled = false;
        const snapshot = accumulated;
        updateThreadMessages(wsId, thrId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantMsg.id ? { ...m, content: snapshot } : m
          )
        );
      };

      try {
        const apiMessages = [...history, userMsg]
          .filter((m) => !m.error && m.content.trim().length > 0)
          .map((m) => ({ role: m.role, content: m.content }));

        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            messages: apiMessages,
            language: state.settings.language,
            responseStyle: state.settings.responseStyle,
            workspacePrompt: activeWorkspace.systemPrompt || undefined,
            agentName: activeAgent?.name,
            agentPrompt: activeAgent?.prompt,
            documents: activeWorkspace.documents.map((d) => ({
              name: d.name,
              content: d.content,
            })),
          }),
        });

        if (!response.ok) {
          let errMsg = `Request failed (${response.status})`;
          try {
            const payload = (await response.json()) as { error?: string };
            if (payload?.error) errMsg = payload.error;
          } catch {
            // Keep default message
          }
          throw new Error(errMsg);
        }

        if (!response.body) {
          throw new Error("No response stream received.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            let payload: { delta?: string; error?: string; done?: boolean };
            try {
              payload = JSON.parse(jsonStr) as {
                delta?: string;
                error?: string;
                done?: boolean;
              };
            } catch {
              continue;
            }
            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.delta) {
              accumulated += payload.delta;
              if (!flushScheduled) {
                flushScheduled = true;
                rafRef.current = requestAnimationFrame(flushContent);
              }
            }
          }
        }

        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        flushContent();
      } catch (err) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        if (err instanceof DOMException && err.name === "AbortError") {
          if (!accumulated.trim()) {
            updateThreadMessages(wsId, thrId, (msgs) =>
              msgs.filter((m) => m.id !== assistantMsg.id)
            );
          }
        } else {
          const message =
            err instanceof Error && err.message
              ? err.message
              : "Something went wrong while generating a response.";
          updateThreadMessages(wsId, thrId, (msgs) =>
            msgs.map((m) =>
              m.id === assistantMsg.id
                ? { ...m, content: message, error: true }
                : m
            )
          );
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (abortRef.current === controller) abortRef.current = null;
        setIsLoading(false);
        setStreamingMsgId(null);
      }
    },
    [
      isLoading,
      activeWorkspace,
      activeThread,
      activeAgent,
      state.settings.language,
      state.settings.responseStyle,
      updateThreadMessages,
    ]
  );

  const handleRegenerate = useCallback(() => {
    if (isLoading) return;
    const msgs = activeThread.messages;
    const lastUserIdx = [...msgs].map((m) => m.role).lastIndexOf("user");
    if (lastUserIdx < 0) return;
    const lastUser = msgs[lastUserIdx];
    const priorHistory = msgs.slice(0, lastUserIdx);
    void sendMessage(lastUser.content, priorHistory);
  }, [isLoading, activeThread.messages, sendMessage]);

  const handleEditUser = useCallback(
    (messageId: string, newContent: string) => {
      if (isLoading) return;
      const idx = activeThread.messages.findIndex((m) => m.id === messageId);
      if (idx < 0) return;
      const priorHistory = activeThread.messages.slice(0, idx);
      void sendMessage(newContent, priorHistory);
    },
    [isLoading, activeThread.messages, sendMessage]
  );

  const handleSelectWorkspace = (workspaceId: string) => {
    const ws = state.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    setState((prev) => ({
      ...prev,
      activeWorkspaceId: ws.id,
      activeThreadId: ws.threads[0]?.id ?? createThread("default").id,
    }));
  };

  const handleSelectThread = (workspaceId: string, threadId: string) => {
    setState((prev) => ({
      ...prev,
      activeWorkspaceId: workspaceId,
      activeThreadId: threadId,
    }));
  };

  const handleCreateWorkspace = (name: string, systemPrompt: string) => {
    const now = Date.now();
    const initialThread = createThread("default");
    const newWsId = createId("ws");
    setState((prev) => ({
      ...prev,
      workspaces: [
        ...prev.workspaces,
        {
          id: newWsId,
          name,
          systemPrompt,
          activeAgentId: null,
          documents: [],
          threads: [initialThread],
          createdAt: now,
          updatedAt: now,
        },
      ],
      activeWorkspaceId: newWsId,
      activeThreadId: initialThread.id,
    }));
  };

  const handleUpdateWorkspace = (
    workspaceId: string,
    name: string,
    systemPrompt: string
  ) => {
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((ws) =>
        ws.id === workspaceId
          ? { ...ws, name, systemPrompt, updatedAt: Date.now() }
          : ws
      ),
    }));
  };

  const handleDeleteWorkspace = (workspaceId: string) => {
    setState((prev) => {
      if (prev.workspaces.length <= 1) return prev;
      const next = prev.workspaces.filter((ws) => ws.id !== workspaceId);
      const nextActive =
        prev.activeWorkspaceId === workspaceId ? next[0] : prev.workspaces.find((w) => w.id === prev.activeWorkspaceId) ?? next[0];
      return {
        ...prev,
        workspaces: next,
        activeWorkspaceId: nextActive.id,
        activeThreadId: nextActive.threads[0].id,
      };
    });
  };

  const handleCreateThread = (workspaceId: string) => {
    const thread = createThread("Thread");
    setState((prev) => ({
      ...prev,
      activeWorkspaceId: workspaceId,
      activeThreadId: thread.id,
      workspaces: prev.workspaces.map((ws) =>
        ws.id === workspaceId
          ? { ...ws, threads: [...ws.threads, thread], updatedAt: Date.now() }
          : ws
      ),
    }));
  };

  const handleDeleteThread = (workspaceId: string, threadId: string) => {
    setState((prev) => {
      const ws = prev.workspaces.find((w) => w.id === workspaceId);
      if (!ws || ws.threads.length <= 1) return prev;
      const remaining = ws.threads.filter((t) => t.id !== threadId);
      const nextActiveThreadId =
        prev.activeWorkspaceId === workspaceId && prev.activeThreadId === threadId
          ? remaining[remaining.length - 1].id
          : prev.activeThreadId;
      return {
        ...prev,
        activeThreadId: nextActiveThreadId,
        workspaces: prev.workspaces.map((w) =>
          w.id === workspaceId ? { ...w, threads: remaining } : w
        ),
      };
    });
  };

  const handleClearActiveThread = () => {
    if (isLoading) handleStop();
    updateThreadMessages(activeWorkspace.id, activeThread.id, () => []);
  };

  const handleSelectAgent = (agentId: string | null) => {
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((ws) =>
        ws.id === activeWorkspace.id ? { ...ws, activeAgentId: agentId } : ws
      ),
    }));
  };

  const handleCreateAgent = (agent: Omit<AgentPreset, "id">) => {
    const created: AgentPreset = { ...agent, id: createId("agent") };
    setState((prev) => ({
      ...prev,
      agents: [...prev.agents, created],
      workspaces: prev.workspaces.map((ws) =>
        ws.id === activeWorkspace.id ? { ...ws, activeAgentId: created.id } : ws
      ),
    }));
  };

  const handleDeleteAgent = (agentId: string) => {
    setState((prev) => ({
      ...prev,
      agents: prev.agents.filter((a) => a.id !== agentId),
      workspaces: prev.workspaces.map((ws) =>
        ws.activeAgentId === agentId ? { ...ws, activeAgentId: null } : ws
      ),
    }));
  };

  const handleAddDocument = (
    workspaceId: string,
    doc: Omit<WorkspaceDocument, "id" | "addedAt">
  ) => {
    const created: WorkspaceDocument = {
      ...doc,
      id: createId("doc"),
      addedAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((ws) =>
        ws.id === workspaceId
          ? { ...ws, documents: [...ws.documents, created] }
          : ws
      ),
    }));
  };

  const handleDeleteDocument = (workspaceId: string, docId: string) => {
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((ws) =>
        ws.id === workspaceId
          ? { ...ws, documents: ws.documents.filter((d) => d.id !== docId) }
          : ws
      ),
    }));
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setState((prev) => ({ ...prev, settings }));
  };

  const handleExportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "neon-codex-backup.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleResetAllData = () => {
    if (isLoading) handleStop();
    clearAppState();
    setState(createDefaultState());
    setInputValue("");
  };

  const modalWorkspace =
    modal.type === "edit-workspace" || modal.type === "documents"
      ? state.workspaces.find((w) => w.id === modal.workspaceId) ?? activeWorkspace
      : activeWorkspace;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#0e0f10] text-[#f3f4f6]">
      {/* Left Sidebar (desktop collapsible + mobile drawer) */}
      {!isDesktopSidebarCollapsed && (
        <Sidebar
          workspaces={state.workspaces}
          activeWorkspaceId={activeWorkspace.id}
          activeThreadId={activeThread.id}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onCollapseDesktop={() => setIsDesktopSidebarCollapsed(true)}
          onSelectWorkspace={handleSelectWorkspace}
          onSelectThread={handleSelectThread}
          onCreateWorkspace={() => setModal({ type: "create-workspace" })}
          onCreateThread={handleCreateThread}
          onDeleteThread={handleDeleteThread}
          onOpenEditWorkspace={(workspaceId) =>
            setModal({ type: "edit-workspace", workspaceId })
          }
          onOpenUploadDoc={(workspaceId) =>
            setModal({ type: "documents", workspaceId })
          }
          onOpenDocuments={() =>
            setModal({ type: "documents", workspaceId: activeWorkspace.id })
          }
          onOpenPrompts={() => setModal({ type: "prompts" })}
          onOpenAgents={() => setModal({ type: "agents" })}
          onOpenSettings={() => setModal({ type: "settings" })}
        />
      )}

      {/* Still render mobile drawer when desktop is collapsed */}
      {isDesktopSidebarCollapsed && isMobileSidebarOpen && (
        <Sidebar
          workspaces={state.workspaces}
          activeWorkspaceId={activeWorkspace.id}
          activeThreadId={activeThread.id}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onCollapseDesktop={() => setIsDesktopSidebarCollapsed(true)}
          onSelectWorkspace={handleSelectWorkspace}
          onSelectThread={handleSelectThread}
          onCreateWorkspace={() => setModal({ type: "create-workspace" })}
          onCreateThread={handleCreateThread}
          onDeleteThread={handleDeleteThread}
          onOpenEditWorkspace={(workspaceId) =>
            setModal({ type: "edit-workspace", workspaceId })
          }
          onOpenUploadDoc={(workspaceId) =>
            setModal({ type: "documents", workspaceId })
          }
          onOpenDocuments={() =>
            setModal({ type: "documents", workspaceId: activeWorkspace.id })
          }
          onOpenPrompts={() => setModal({ type: "prompts" })}
          onOpenAgents={() => setModal({ type: "agents" })}
          onOpenSettings={() => setModal({ type: "settings" })}
        />
      )}

      {/* Framed Main Canvas matching the reference image */}
      <div className="flex min-w-0 flex-1 p-2 md:py-2.5 md:pr-2.5 md:pl-0">
        <main className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#2a2c30] bg-[#1b1c1e]">
          {/* Minimal utility bar: mobile menu, sidebar expand when collapsed, and subtle active thread header during chat */}
          {(isDesktopSidebarCollapsed || !isEmptyThread) && (
            <header className="flex h-12 shrink-0 items-center justify-between px-3 sm:px-4">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(true)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9ca0a6] hover:bg-white/[0.06] hover:text-white md:hidden"
                  aria-label="Open menu"
                >
                  <Menu className="h-4 w-4" />
                </button>
                {isDesktopSidebarCollapsed && (
                  <button
                    type="button"
                    onClick={() => setIsDesktopSidebarCollapsed(false)}
                    className="hidden h-8 items-center gap-2 rounded-lg px-2 text-xs font-medium text-[#d4d6da] hover:bg-white/[0.06] hover:text-white md:inline-flex"
                    aria-label="Expand sidebar"
                  >
                    <PanelLeftOpen className="h-4 w-4" />
                    <NeonCodexMark className="h-3.5 w-5" />
                    <span>Neon Codex</span>
                  </button>
                )}
                {!isEmptyThread && (
                  <div className="flex min-w-0 items-center gap-1.5 text-xs text-[#8e9297]">
                    <span className="truncate font-medium text-[#d4d6da]">
                      {activeWorkspace.name}
                    </span>
                    <span aria-hidden="true">/</span>
                    <span className="truncate">{activeThread.name}</span>
                  </div>
                )}
              </div>

              {!isEmptyThread && (
                <button
                  type="button"
                  onClick={handleClearActiveThread}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-[#8e9297] transition-colors hover:bg-white/[0.06] hover:text-white"
                  title="Clear thread messages"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              )}
            </header>
          )}

          {/* Mobile menu button floating cleanly on empty state */}
          {isEmptyThread && !isDesktopSidebarCollapsed && (
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="absolute left-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#2f3136] bg-[#232427] text-[#e5e7eb] md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}

          {isEmptyThread ? (
            /* Exact Empty / Welcome State matching reference screenshot */
            <div className="flex flex-1 flex-col items-center justify-center px-4 pb-10 sm:px-6">
              <div className="w-full max-w-[660px] animate-nc-in">
                <h1 className="font-display mb-7 text-center text-[26px] font-medium tracking-[-0.02em] text-white sm:text-[30px]">
                  How can I help you today?
                </h1>

                <ChatInput
                  value={inputValue}
                  onChange={setInputValue}
                  onSend={(override) => void sendMessage(override ?? inputValue)}
                  onStop={handleStop}
                  isLoading={isLoading}
                  language={state.settings.language}
                  onLanguageChange={(language) =>
                    handleUpdateSettings({ ...state.settings, language })
                  }
                  responseStyle={state.settings.responseStyle}
                  onResponseStyleChange={(responseStyle) =>
                    handleUpdateSettings({ ...state.settings, responseStyle })
                  }
                  agents={state.agents}
                  activeAgentId={activeWorkspace.activeAgentId}
                  onSelectAgent={handleSelectAgent}
                  variant="hero"
                />

                {/* 3 exact action buttons below composer matching reference */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModal({ type: "agents" })}
                    className="h-9 rounded-full border border-[#2e3035] bg-[#252629] px-4 text-[13px] font-medium text-[#d4d6da] transition-colors hover:border-[#42454d] hover:bg-[#2d2f34] hover:text-white whitespace-nowrap"
                  >
                    Create an Agent
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setModal({
                        type: "edit-workspace",
                        workspaceId: activeWorkspace.id,
                      })
                    }
                    className="h-9 rounded-full border border-[#2e3035] bg-[#252629] px-4 text-[13px] font-medium text-[#d4d6da] transition-colors hover:border-[#42454d] hover:bg-[#2d2f34] hover:text-white whitespace-nowrap"
                  >
                    Edit Workspace
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setModal({
                        type: "documents",
                        workspaceId: activeWorkspace.id,
                      })
                    }
                    className="h-9 rounded-full border border-[#2e3035] bg-[#252629] px-4 text-[13px] font-medium text-[#d4d6da] transition-colors hover:border-[#42454d] hover:bg-[#2d2f34] hover:text-white whitespace-nowrap"
                  >
                    Upload a Document
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Active Conversation Thread View */
            <>
              <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
                <div className="mx-auto w-full max-w-[760px] space-y-6">
                  {activeThread.messages.map((msg, idx) => {
                    const isLastAssistant =
                      msg.role === "assistant" &&
                      idx === activeThread.messages.length - 1;
                    return (
                      <MessageBubble
                        key={msg.id}
                        message={msg}
                        isStreaming={isLoading && msg.id === streamingMsgId}
                        canRegenerate={isLastAssistant && !isLoading}
                        onRetry={isLastAssistant ? handleRegenerate : undefined}
                        onRegenerate={isLastAssistant ? handleRegenerate : undefined}
                        onEditUser={msg.role === "user" ? handleEditUser : undefined}
                      />
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              </div>

              <div className="shrink-0 px-4 pt-2 pb-4 sm:px-6">
                <div className="mx-auto w-full max-w-[760px]">
                  <ChatInput
                    value={inputValue}
                    onChange={setInputValue}
                    onSend={(override) => void sendMessage(override ?? inputValue)}
                    onStop={handleStop}
                    isLoading={isLoading}
                    language={state.settings.language}
                    onLanguageChange={(language) =>
                      handleUpdateSettings({ ...state.settings, language })
                    }
                    responseStyle={state.settings.responseStyle}
                    onResponseStyleChange={(responseStyle) =>
                      handleUpdateSettings({ ...state.settings, responseStyle })
                    }
                    agents={state.agents}
                    activeAgentId={activeWorkspace.activeAgentId}
                    onSelectAgent={handleSelectAgent}
                    variant="dock"
                  />
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      {modal.type === "agents" && (
        <AgentsModal
          agents={state.agents}
          activeAgentId={activeWorkspace.activeAgentId}
          onClose={() => setModal({ type: "none" })}
          onCreateAgent={handleCreateAgent}
          onDeleteAgent={handleDeleteAgent}
          onSelectAgent={handleSelectAgent}
        />
      )}

      {modal.type === "create-workspace" && (
        <WorkspaceModal
          mode="create"
          canDelete={false}
          onClose={() => setModal({ type: "none" })}
          onSave={handleCreateWorkspace}
        />
      )}

      {modal.type === "edit-workspace" && (
        <WorkspaceModal
          mode="edit"
          workspace={modalWorkspace}
          canDelete={state.workspaces.length > 1}
          onClose={() => setModal({ type: "none" })}
          onSave={(name, prompt) =>
            handleUpdateWorkspace(modalWorkspace.id, name, prompt)
          }
          onDelete={() => handleDeleteWorkspace(modalWorkspace.id)}
        />
      )}

      {modal.type === "documents" && (
        <DocumentsModal
          workspace={modalWorkspace}
          onClose={() => setModal({ type: "none" })}
          onAddDocument={(doc) => handleAddDocument(modalWorkspace.id, doc)}
          onDeleteDocument={(docId) =>
            handleDeleteDocument(modalWorkspace.id, docId)
          }
        />
      )}

      {modal.type === "prompts" && (
        <PromptsModal
          onClose={() => setModal({ type: "none" })}
          onUsePrompt={(prompt) => setInputValue(prompt)}
        />
      )}

      {modal.type === "settings" && (
        <SettingsModal
          settings={state.settings}
          onClose={() => setModal({ type: "none" })}
          onUpdateSettings={handleUpdateSettings}
          onExportData={handleExportData}
          onResetAllData={handleResetAllData}
        />
      )}
    </div>
  );
}
