import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  Bot,
  Code2,
  Download,
  FileText,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  AgentPreset,
  AppSettings,
  LanguagePreference,
  ResponseStyle,
  Workspace,
  WorkspaceDocument,
} from "../types/chat";
import { formatBytes } from "../utils/storage";

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

function ModalShell({ title, subtitle, onClose, children }: ModalShellProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#303237] bg-[#1a1b1e] text-[#f3f4f6] shadow-2xl shadow-black/80 animate-nc-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#2a2c30] px-5 py-4">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-white">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#90949a]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#90949a] hover:bg-white/[0.06] hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[72vh] overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Create / Edit Agent Modal ---------- */
interface AgentsModalProps {
  agents: AgentPreset[];
  activeAgentId: string | null;
  onClose: () => void;
  onCreateAgent: (agent: Omit<AgentPreset, "id">) => void;
  onDeleteAgent: (agentId: string) => void;
  onSelectAgent: (agentId: string | null) => void;
}

export function AgentsModal({
  agents,
  activeAgentId,
  onClose,
  onCreateAgent,
  onDeleteAgent,
  onSelectAgent,
}: AgentsModalProps) {
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [description, setDescription] = useState("");
  const [prompt, setPrompt] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPrompt = prompt.trim();
    if (!cleanName || !cleanPrompt) return;
    const cleanHandle = (handle.trim() || cleanName)
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 20) || "agent";
    onCreateAgent({
      name: cleanName,
      handle: cleanHandle,
      description: description.trim() || "Custom assistant",
      prompt: cleanPrompt,
    });
    setName("");
    setHandle("");
    setDescription("");
    setPrompt("");
  };

  return (
    <ModalShell
      title="Agents"
      subtitle="Switch or create focused assistants for coding and daily tasks"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#90949a]">
              Available agents
            </span>
            {activeAgentId && (
              <button
                type="button"
                onClick={() => onSelectAgent(null)}
                className="text-xs text-[#c9cbcf] hover:text-white"
              >
                Use default
              </button>
            )}
          </div>
          {agents.map((agent) => {
            const active = agent.id === activeAgentId;
            return (
              <div
                key={agent.id}
                className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${
                  active
                    ? "border-[#4b4f57] bg-[#26282c]"
                    : "border-[#2a2c30] bg-[#1f2023]"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-medium text-white">
                    <Bot className="h-3.5 w-3.5 text-[#a1a5aa]" />
                    <span className="truncate">{agent.name}</span>
                    <span className="font-mono text-xs text-[#8e9297]">
                      @{agent.handle}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#90949a]">
                    {agent.description}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectAgent(active ? null : agent.id);
                      onClose();
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-white text-[#111214]"
                        : "border border-[#363940] bg-[#2a2c31] text-white hover:bg-[#34373d]"
                    }`}
                  >
                    {active ? "Active" : "Use"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAgent(agent.id)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#8e9297] hover:bg-white/[0.06] hover:text-white"
                    aria-label={`Delete ${agent.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 border-t border-[#2a2c30] pt-4">
          <div className="text-xs font-medium text-white">Create new agent</div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Agent name (e.g. SQL Helper)"
              className="h-9 rounded-lg border border-[#303237] bg-[#141517] px-3 text-xs text-white placeholder-[#7c8086] outline-none focus:border-[#4b4f57]"
              required
            />
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="Handle (e.g. sql)"
              className="h-9 rounded-lg border border-[#303237] bg-[#141517] px-3 text-xs text-white placeholder-[#7c8086] outline-none focus:border-[#4b4f57]"
            />
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description"
            className="h-9 w-full rounded-lg border border-[#303237] bg-[#141517] px-3 text-xs text-white placeholder-[#7c8086] outline-none focus:border-[#4b4f57]"
          />
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder="Instructions for how this agent should respond..."
            className="w-full resize-none rounded-lg border border-[#303237] bg-[#141517] p-3 text-xs leading-relaxed text-white placeholder-[#7c8086] outline-none focus:border-[#4b4f57]"
            required
          />
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-4 text-xs font-semibold text-[#111214] hover:bg-[#e5e7eb]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create agent</span>
          </button>
        </form>
      </div>
    </ModalShell>
  );
}

/* ---------- Edit / Create Workspace Modal ---------- */
interface WorkspaceModalProps {
  mode: "create" | "edit";
  workspace?: Workspace;
  canDelete: boolean;
  onClose: () => void;
  onSave: (name: string, systemPrompt: string) => void;
  onDelete?: () => void;
}

export function WorkspaceModal({
  mode,
  workspace,
  canDelete,
  onClose,
  onSave,
  onDelete,
}: WorkspaceModalProps) {
  const [name, setName] = useState(workspace?.name ?? "");
  const [systemPrompt, setSystemPrompt] = useState(workspace?.systemPrompt ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed, systemPrompt.trim());
    onClose();
  };

  return (
    <ModalShell
      title={mode === "create" ? "Create Workspace" : "Edit Workspace"}
      subtitle={
        mode === "create"
          ? "Organize threads, prompts, and reference files in one workspace"
          : "Customize this workspace name and system instructions"
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#c9cbcf]">
            Workspace name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Python Projects, Daily Life"
            className="h-10 w-full rounded-lg border border-[#303237] bg-[#141517] px-3 text-sm text-white placeholder-[#7c8086] outline-none focus:border-[#4b4f57]"
            required
            autoFocus
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#c9cbcf]">
            Custom instructions
          </label>
          <textarea
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            rows={4}
            placeholder="Optional instructions applied to every thread in this workspace..."
            className="w-full resize-none rounded-lg border border-[#303237] bg-[#141517] p-3 text-sm leading-relaxed text-white placeholder-[#7c8086] outline-none focus:border-[#4b4f57]"
          />
        </div>
        <div className="flex items-center justify-between pt-1">
          {mode === "edit" && canDelete && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#3a3c42] px-3 text-xs text-[#c9cbcf] hover:bg-white/[0.06] hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete workspace</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg px-3 text-xs text-[#9ca0a6] hover:bg-white/[0.06] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-white px-4 text-xs font-semibold text-[#111214] hover:bg-[#e5e7eb]"
            >
              {mode === "create" ? "Create" : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

/* ---------- Upload / Manage Documents Modal ---------- */
interface DocumentsModalProps {
  workspace: Workspace;
  onClose: () => void;
  onAddDocument: (doc: Omit<WorkspaceDocument, "id" | "addedAt">) => void;
  onDeleteDocument: (docId: string) => void;
}

export function DocumentsModal({
  workspace,
  onClose,
  onAddDocument,
  onDeleteDocument,
}: DocumentsModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    setError(null);

    for (const file of files) {
      if (file.size > 200 * 1024) {
        setError(`"${file.name}" is larger than 200 KB.`);
        continue;
      }
      try {
        const text = await file.text();
        onAddDocument({
          name: file.name,
          content: text.slice(0, 6000),
          size: file.size,
        });
      } catch {
        setError(`Could not read "${file.name}".`);
      }
    }
  };

  return (
    <ModalShell
      title="Workspace Documents"
      subtitle={`Attached to "${workspace.name}" — referenced automatically in chat`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.html,.css,.sql,.xml,.yaml,.yml,.sh"
          onChange={handleFiles}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#3a3d45] bg-[#16171a] px-4 py-6 text-center transition-colors hover:border-[#5b5f69] hover:bg-[#1c1d21]"
        >
          <Upload className="mb-2 h-5 w-5 text-[#c9cbcf]" />
          <span className="text-sm font-medium text-white">
            Click to upload files
          </span>
          <span className="mt-1 text-xs text-[#8e9297]">
            Supports code, .md, .txt, .json, .csv (up to 200 KB each)
          </span>
        </button>

        {error && <p className="text-xs text-[#e5e7eb]">{error}</p>}

        <div className="space-y-2">
          {workspace.documents.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#7c8086]">
              No documents attached to this workspace yet.
            </p>
          ) : (
            workspace.documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#2a2c30] bg-[#1f2023] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-[#9ca0a6]" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-white">
                      {doc.name}
                    </div>
                    <div className="text-[11px] text-[#8e9297] tabular-nums">
                      {formatBytes(doc.size)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDocument(doc.id)}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8e9297] hover:bg-white/[0.06] hover:text-white"
                  aria-label={`Remove ${doc.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------- Quick Prompts Modal ---------- */
interface PromptsModalProps {
  onClose: () => void;
  onUsePrompt: (prompt: string) => void;
}

const QUICK_PROMPTS = [
  {
    category: "Coding",
    title: "Debug an error",
    prompt: "Help me debug this error and show the exact fix:\n\n",
  },
  {
    category: "Coding",
    title: "Build a feature",
    prompt: "Write clean TypeScript/React code for a responsive feature that ",
  },
  {
    category: "Coding",
    title: "Optimize a function",
    prompt: "Review this code for bugs, edge cases, and performance improvements:\n\n",
  },
  {
    category: "Daily",
    title: "Plan my day",
    prompt: "Turn these tasks into a realistic time-blocked daily schedule:\n\n",
  },
  {
    category: "Daily",
    title: "Draft a clear email",
    prompt: "Write a short, polite, clear email to ",
  },
  {
    category: "Daily",
    title: "Summarize notes",
    prompt: "Summarize these notes into crisp bullet points and action items:\n\n",
  },
];

export function PromptsModal({ onClose, onUsePrompt }: PromptsModalProps) {
  return (
    <ModalShell
      title="Quick Prompts"
      subtitle="Jump straight into common coding and daily life tasks"
      onClose={onClose}
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {QUICK_PROMPTS.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => {
              onUsePrompt(item.prompt);
              onClose();
            }}
            className="flex flex-col items-start rounded-xl border border-[#2a2c30] bg-[#1f2023] p-3 text-left transition-colors hover:border-[#41444c] hover:bg-[#26282c]"
          >
            <div className="flex w-full items-center justify-between text-[11px] text-[#8e9297]">
              <span>{item.category}</span>
              <Code2 className="h-3.5 w-3.5" />
            </div>
            <span className="mt-1.5 text-sm font-medium text-white">
              {item.title}
            </span>
          </button>
        ))}
      </div>
    </ModalShell>
  );
}

/* ---------- Settings Modal ---------- */
interface SettingsModalProps {
  settings: AppSettings;
  onClose: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onExportData: () => void;
  onResetAllData: () => void;
}

export function SettingsModal({
  settings,
  onClose,
  onUpdateSettings,
  onExportData,
  onResetAllData,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <ModalShell
      title="Settings"
      subtitle="Manage reply preferences and local workspace data"
      onClose={onClose}
    >
      <div className="space-y-5">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#c9cbcf]">
            Default reply language
          </label>
          <select
            value={settings.language}
            onChange={(e) =>
              onUpdateSettings({
                ...settings,
                language: e.target.value as LanguagePreference,
              })
            }
            className="h-10 w-full rounded-lg border border-[#303237] bg-[#141517] px-3 text-sm text-white outline-none focus:border-[#4b4f57]"
          >
            <option value="auto">Auto match my message</option>
            <option value="en">English</option>
            <option value="roman-ur">Roman Urdu</option>
            <option value="ur">Urdu (اردو)</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#c9cbcf]">
            Response style
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(["balanced", "concise", "detailed"] as ResponseStyle[]).map(
              (style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, responseStyle: style })}
                  className={`h-9 rounded-lg border text-xs font-medium capitalize transition-colors ${
                    settings.responseStyle === style
                      ? "border-white bg-white text-[#111214]"
                      : "border-[#303237] bg-[#141517] text-[#c9cbcf] hover:bg-[#232427]"
                  }`}
                >
                  {style}
                </button>
              )
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-[#2a2c30] pt-4">
          <div className="text-xs font-medium text-[#c9cbcf]">Local data</div>
          <p className="text-xs text-[#8e9297]">
            All workspaces, threads, agents, and documents stay locally in your browser with no account required.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onExportData}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#34373e] bg-[#232427] px-3 text-xs font-medium text-white hover:bg-[#2d2f34]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="h-9 rounded-lg bg-white px-3 text-xs font-semibold text-[#111214] hover:bg-[#e5e7eb]"
                >
                  Confirm reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="h-9 rounded-lg px-2 text-xs text-[#9ca0a6] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#34373e] bg-[#232427] px-3 text-xs font-medium text-[#c9cbcf] hover:bg-[#2d2f34] hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear all data</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
