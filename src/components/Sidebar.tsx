import { useMemo, useState } from "react";
import {
  BookOpen,
  Bot,
  FileText,
  GripVertical,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import type { Workspace } from "../types/chat";
import { NeonCodexLogo } from "./NeonCodexLogo";

interface SidebarProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  activeThreadId: string;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onCollapseDesktop: () => void;
  onSelectWorkspace: (workspaceId: string) => void;
  onSelectThread: (workspaceId: string, threadId: string) => void;
  onCreateWorkspace: () => void;
  onCreateThread: (workspaceId: string) => void;
  onDeleteThread: (workspaceId: string, threadId: string) => void;
  onOpenEditWorkspace: (workspaceId: string) => void;
  onOpenUploadDoc: (workspaceId: string) => void;
  onOpenDocuments: () => void;
  onOpenPrompts: () => void;
  onOpenAgents: () => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  workspaces,
  activeWorkspaceId,
  activeThreadId,
  isMobileOpen,
  onCloseMobile,
  onCollapseDesktop,
  onSelectWorkspace,
  onSelectThread,
  onCreateWorkspace,
  onCreateThread,
  onDeleteThread,
  onOpenEditWorkspace,
  onOpenUploadDoc,
  onOpenDocuments,
  onOpenPrompts,
  onOpenAgents,
  onOpenSettings,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredWorkspaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return workspaces;
    return workspaces.filter((ws) => {
      if (ws.name.toLowerCase().includes(q)) return true;
      return ws.threads.some(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.messages.some((m) => m.content.toLowerCase().includes(q))
      );
    });
  }, [workspaces, searchQuery]);

  const content = (
    <aside className="flex h-full w-[256px] shrink-0 flex-col bg-[#0e0f10] px-3 py-3 text-[#f3f4f6] select-none">
      {/* Top brand row */}
      <div className="mb-5 flex items-center justify-between px-1 pt-0.5">
        <NeonCodexLogo />
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onCollapseDesktop();
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9ca0a6] transition-colors hover:bg-[#1e2022] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
          aria-label="Toggle sidebar"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="h-[17px] w-[17px]" />
        </button>
      </div>

      {/* Search + white square Add button */}
      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7c8086]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search workspaces and threads"
            className="h-9 w-full rounded-lg border border-[#2a2c30] bg-[#1a1b1d] pl-8 pr-2.5 text-[13px] text-[#f3f4f6] placeholder-[#7c8086] outline-none transition-colors focus:border-[#45484f]"
          />
        </div>
        <button
          type="button"
          onClick={onCreateWorkspace}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#111214] transition-transform hover:bg-[#e7e8ea] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          aria-label="New workspace"
          title="Create new workspace"
        >
          <Plus className="h-4 w-4 stroke-[2.4]" />
        </button>
      </div>

      {/* Workspace & Thread list */}
      <div className="flex-1 overflow-y-auto pr-0.5 space-y-2">
        {filteredWorkspaces.length === 0 ? (
          <div className="px-2 py-8 text-center text-xs text-[#7c8086]">
            No matching workspaces
          </div>
        ) : (
          filteredWorkspaces.map((ws) => {
            const isActive = ws.id === activeWorkspaceId;
            return (
              <div key={ws.id} className="space-y-1">
                <div
                  className={`group flex h-9 items-center justify-between rounded-lg border px-2 transition-colors ${
                    isActive
                      ? "border-[#32343a] bg-[#252629] text-white"
                      : "border-[#26282b] bg-[#191a1c] text-[#d4d6da] hover:border-[#32343a] hover:bg-[#202124]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectWorkspace(ws.id);
                      onCloseMobile();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left focus-visible:outline-none"
                  >
                    <GripVertical
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? "text-[#a1a5aa]" : "text-[#63676d]"
                      }`}
                    />
                    <span className="truncate text-[13px] font-medium">
                      {ws.name}
                    </span>
                  </button>

                  {isActive && (
                    <div className="ml-1 flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenUploadDoc(ws.id)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#a1a5aa] transition-colors hover:bg-white/[0.08] hover:text-white"
                        aria-label="Upload document"
                        title="Upload document"
                      >
                        <Upload className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditWorkspace(ws.id)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#a1a5aa] transition-colors hover:bg-white/[0.08] hover:text-white"
                        aria-label="Edit workspace"
                        title="Workspace settings"
                      >
                        <Settings className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Expanded thread tree for the active workspace */}
                {isActive && (
                  <div className="relative pl-5 pt-0.5 pb-1 space-y-1">
                    {ws.threads.map((thread, idx) => {
                      const isActiveThread = thread.id === activeThreadId;
                      const isLast = idx === ws.threads.length - 1;
                      return (
                        <div key={thread.id} className="relative flex items-center">
                          {/* Curved L-shaped branch connector matching reference */}
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute -left-[11px] top-0 w-[11px] border-l border-b border-[#55585e] rounded-bl-md ${
                              idx === 0 ? "h-[18px] -top-1" : "h-[24px] -top-2"
                            }`}
                          />
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -left-[11px] top-[16px] bottom-[-6px] border-l border-[#55585e]"
                            />
                          )}

                          <div
                            className={`group/thread flex h-8 w-full items-center justify-between rounded-md px-2.5 text-[13px] transition-colors ${
                              isActiveThread
                                ? "bg-[#242529] text-white"
                                : "text-[#b6bac0] hover:bg-[#1b1c1f] hover:text-white"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onSelectThread(ws.id, thread.id);
                                onCloseMobile();
                              }}
                              className="min-w-0 flex-1 truncate text-left focus-visible:outline-none"
                            >
                              {thread.name}
                            </button>
                            {ws.threads.length > 1 && (
                              <button
                                type="button"
                                onClick={() => onDeleteThread(ws.id, thread.id)}
                                className={`ml-1.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#90949a] transition-opacity hover:bg-white/[0.08] hover:text-white ${
                                  isActiveThread
                                    ? "opacity-90"
                                    : "opacity-0 group-hover/thread:opacity-100"
                                }`}
                                aria-label={`Delete thread ${thread.name}`}
                                title="Delete thread"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        onCreateThread(ws.id);
                        onCloseMobile();
                      }}
                      className="flex h-8 w-full items-center gap-2 rounded-md pl-1.5 pr-2 text-[13px] font-medium text-[#d4d6da] transition-colors hover:bg-[#1b1c1f] hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#c9cbcf]" />
                      <span>New Thread</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom circular icon dock matching reference */}
      <div className="mt-3 flex items-center justify-around px-2 pt-3">
        <button
          type="button"
          onClick={() => {
            onOpenDocuments();
            onCloseMobile();
          }}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#212326] text-[#e5e7eb] transition-colors hover:bg-[#2f3237] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
          aria-label="Workspace documents"
          title="Documents"
        >
          <FileText className="h-[15px] w-[15px]" />
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenPrompts();
            onCloseMobile();
          }}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#212326] text-[#e5e7eb] transition-colors hover:bg-[#2f3237] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
          aria-label="Quick prompts"
          title="Coding & daily prompts"
        >
          <BookOpen className="h-[15px] w-[15px]" />
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenAgents();
            onCloseMobile();
          }}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#212326] text-[#e5e7eb] transition-colors hover:bg-[#2f3237] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
          aria-label="Agents"
          title="Agents"
        >
          <Bot className="h-[15px] w-[15px]" />
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#212326] text-[#e5e7eb] transition-colors hover:bg-[#2f3237] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
          aria-label="Settings"
          title="Settings"
        >
          <Wrench className="h-[15px] w-[15px]" />
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop rail */}
      <div className="hidden h-full md:flex">{content}</div>

      {/* Mobile drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-2xl shadow-black/80">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
