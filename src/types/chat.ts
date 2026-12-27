export type MessageRole = "user" | "assistant";

export type LanguagePreference = "auto" | "en" | "ur" | "roman-ur";

export type ResponseStyle = "balanced" | "concise" | "detailed";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
  error?: boolean;
}

export interface ChatThread {
  id: string;
  name: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceDocument {
  id: string;
  name: string;
  content: string;
  size: number;
  addedAt: number;
}

export interface AgentPreset {
  id: string;
  name: string;
  handle: string;
  description: string;
  prompt: string;
}

export interface Workspace {
  id: string;
  name: string;
  systemPrompt: string;
  activeAgentId: string | null;
  documents: WorkspaceDocument[];
  threads: ChatThread[];
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  language: LanguagePreference;
  responseStyle: ResponseStyle;
}

export interface AppState {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  activeThreadId: string;
  agents: AgentPreset[];
  settings: AppSettings;
}
