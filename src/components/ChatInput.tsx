import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import {
  ArrowUp,
  AtSign,
  Check,
  Mic,
  MicOff,
  Paperclip,
  SlidersHorizontal,
  Square,
  SquareSlash,
} from "lucide-react";
import type {
  AgentPreset,
  LanguagePreference,
  ResponseStyle,
} from "../types/chat";

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (overrideText?: string) => void;
  onStop: () => void;
  isLoading: boolean;
  language: LanguagePreference;
  onLanguageChange: (lang: LanguagePreference) => void;
  responseStyle: ResponseStyle;
  onResponseStyleChange: (style: ResponseStyle) => void;
  agents: AgentPreset[];
  activeAgentId: string | null;
  onSelectAgent: (agentId: string | null) => void;
  variant?: "hero" | "dock";
}

interface SpeechRecognitionResultLike {
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SLASH_COMMANDS = [
  { cmd: "/code", desc: "Write clean code for a task", template: "Write clean, production-ready code for: " },
  { cmd: "/debug", desc: "Find and fix a bug", template: "Debug this code and explain the root cause:\n\n" },
  { cmd: "/explain", desc: "Explain a concept clearly", template: "Explain this step by step in simple terms: " },
  { cmd: "/refactor", desc: "Improve existing code", template: "Refactor this code to be cleaner and faster:\n\n" },
  { cmd: "/plan", desc: "Build a daily schedule or checklist", template: "Create a clear action plan for: " },
  { cmd: "/email", desc: "Draft a concise message or email", template: "Draft a clear, natural email about: " },
  { cmd: "/summarize", desc: "Summarize notes into key points", template: "Summarize the key points from this:\n\n" },
];

const LANGUAGE_OPTIONS: { id: LanguagePreference; label: string }[] = [
  { id: "auto", label: "Auto match" },
  { id: "en", label: "English" },
  { id: "roman-ur", label: "Roman Urdu" },
  { id: "ur", label: "Urdu (اردو)" },
];

const STYLE_OPTIONS: { id: ResponseStyle; label: string; desc: string }[] = [
  { id: "balanced", label: "Balanced", desc: "Clear & practical" },
  { id: "concise", label: "Concise", desc: "Short & direct" },
  { id: "detailed", label: "Detailed", desc: "Step by step" },
];

type OpenPopover = "slash" | "agent" | "lang" | "style" | null;

export function ChatInput({
  value,
  onChange,
  onSend,
  onStop,
  isLoading,
  language,
  onLanguageChange,
  responseStyle,
  onResponseStyleChange,
  agents,
  activeAgentId,
  onSelectAgent,
  variant = "dock",
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const [isListening, setIsListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const canSend = value.trim().length > 0 && !isLoading;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = variant === "hero" ? 180 : 160;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [value, variant]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenPopover(null);
      }
    };
    if (openPopover) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [openPopover]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        setOpenPopover(null);
        onSend();
      }
    } else if (e.key === "Escape") {
      setOpenPopover(null);
    }
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 150 * 1024) {
      setNotice("Please attach a text or code file under 150 KB.");
      return;
    }
    try {
      const text = await file.text();
      const snippet = `\`\`\`${file.name}\n${text.slice(0, 6000)}\n\`\`\``;
      const next = value.trim() ? `${value.trim()}\n\n${snippet}` : snippet;
      onChange(next);
      setNotice(`Attached ${file.name}`);
      textareaRef.current?.focus();
    } catch {
      setNotice("Could not read that file.");
    }
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setNotice("Voice input is not supported in this browser.");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = language === "ur" ? "ur-PK" : "en-US";
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onChange(value.trim() ? `${value.trim()} ${transcript}` : transcript);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        setNotice("Microphone permission denied or unavailable.");
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setNotice("Unable to start voice input.");
    }
  };

  const activeAgent = agents.find((a) => a.id === activeAgentId) ?? null;

  return (
    <div ref={containerRef} className="relative w-full">
      {notice && (
        <div className="mb-2 flex justify-center">
          <div className="rounded-lg border border-[#32343a] bg-[#25262a] px-3 py-1.5 text-xs text-[#e5e7eb] shadow-lg">
            {notice}
          </div>
        </div>
      )}

      {/* Slash commands popover */}
      {openPopover === "slash" && (
        <div
          className={`absolute left-0 z-30 w-64 rounded-xl border border-[#32343a] bg-[#1e1f22] p-1.5 shadow-2xl shadow-black/70 animate-nc-in ${
            variant === "hero" ? "top-full mt-2" : "bottom-full mb-2"
          }`}
        >
          <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#8e9297]">
            Quick commands
          </div>
          {SLASH_COMMANDS.map((item) => (
            <button
              key={item.cmd}
              type="button"
              onClick={() => {
                onChange(item.template);
                setOpenPopover(null);
                textareaRef.current?.focus();
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-[#2a2c31]"
            >
              <span className="font-mono text-white">{item.cmd}</span>
              <span className="ml-3 truncate text-[#8e9297]">{item.desc}</span>
            </button>
          ))}
        </div>
      )}

      {/* Agents popover */}
      {openPopover === "agent" && (
        <div
          className={`absolute left-8 z-30 w-64 rounded-xl border border-[#32343a] bg-[#1e1f22] p-1.5 shadow-2xl shadow-black/70 animate-nc-in ${
            variant === "hero" ? "top-full mt-2" : "bottom-full mb-2"
          }`}
        >
          <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#8e9297]">
            Active agent
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectAgent(null);
              setOpenPopover(null);
            }}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[#d4d6da] transition-colors hover:bg-[#2a2c31]"
          >
            <span>Default assistant</span>
            {activeAgentId === null && <Check className="h-3.5 w-3.5 text-white" />}
          </button>
          {agents.map((agent) => (
            <button
              key={agent.id}
              type="button"
              onClick={() => {
                onSelectAgent(agent.id);
                setOpenPopover(null);
                setNotice(`Agent switched to @${agent.handle}`);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-[#2a2c31]"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-white">@{agent.handle}</div>
                <div className="truncate text-[11px] text-[#8e9297]">{agent.name}</div>
              </div>
              {activeAgentId === agent.id && (
                <Check className="h-3.5 w-3.5 shrink-0 text-white" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Language popover */}
      {openPopover === "lang" && (
        <div
          className={`absolute left-16 z-30 w-48 rounded-xl border border-[#32343a] bg-[#1e1f22] p-1.5 shadow-2xl shadow-black/70 animate-nc-in ${
            variant === "hero" ? "top-full mt-2" : "bottom-full mb-2"
          }`}
        >
          <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#8e9297]">
            Reply language
          </div>
          {LANGUAGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onLanguageChange(opt.id);
                setOpenPopover(null);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[#e5e7eb] transition-colors hover:bg-[#2a2c31]"
            >
              <span>{opt.label}</span>
              {language === opt.id && <Check className="h-3.5 w-3.5 text-white" />}
            </button>
          ))}
        </div>
      )}

      {/* Style popover */}
      {openPopover === "style" && (
        <div
          className={`absolute left-24 z-30 w-52 rounded-xl border border-[#32343a] bg-[#1e1f22] p-1.5 shadow-2xl shadow-black/70 animate-nc-in ${
            variant === "hero" ? "top-full mt-2" : "bottom-full mb-2"
          }`}
        >
          <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#8e9297]">
            Response style
          </div>
          {STYLE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onResponseStyleChange(opt.id);
                setOpenPopover(null);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-[#2a2c31]"
            >
              <div>
                <div className="font-medium text-white">{opt.label}</div>
                <div className="text-[11px] text-[#8e9297]">{opt.desc}</div>
              </div>
              {responseStyle === opt.id && (
                <Check className="h-3.5 w-3.5 shrink-0 text-white" />
              )}
            </button>
          ))}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.html,.css,.sql,.xml,.yaml,.yml,.sh"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Composer box matching the reference screenshot */}
      <div className="rounded-xl border border-[#303236] bg-[#232427] px-3.5 pt-3 pb-2.5 transition-colors focus-within:border-[#474a52]">
        <textarea
          ref={textareaRef}
          rows={variant === "hero" ? 2 : 1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Send a message"
          aria-label="Send a message"
          dir="auto"
          className="w-full resize-none bg-transparent text-[14.5px] leading-relaxed text-[#f3f4f6] placeholder-[#8e9297] outline-none"
        />

        <div className="mt-2 flex items-center justify-between gap-2">
          {/* Left 5 functional icon buttons matching reference */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9ca0a6] transition-colors hover:bg-white/[0.06] hover:text-white"
              aria-label="Attach code or text file"
              title="Attach file"
            >
              <Paperclip className="h-[16px] w-[16px]" />
            </button>
            <button
              type="button"
              onClick={() =>
                setOpenPopover((prev) => (prev === "slash" ? null : "slash"))
              }
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-white/[0.06] hover:text-white ${
                openPopover === "slash" ? "bg-white/[0.08] text-white" : "text-[#9ca0a6]"
              }`}
              aria-label="Slash commands"
              title="Quick commands"
            >
              <SquareSlash className="h-[16px] w-[16px]" />
            </button>
            <button
              type="button"
              onClick={() =>
                setOpenPopover((prev) => (prev === "agent" ? null : "agent"))
              }
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-white/[0.06] hover:text-white ${
                openPopover === "agent" || activeAgent
                  ? "bg-white/[0.08] text-white"
                  : "text-[#9ca0a6]"
              }`}
              aria-label="Select agent"
              title={activeAgent ? `Agent: @${activeAgent.handle}` : "Switch agent"}
            >
              <AtSign className="h-[16px] w-[16px]" />
            </button>
            <button
              type="button"
              onClick={() =>
                setOpenPopover((prev) => (prev === "lang" ? null : "lang"))
              }
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-white/[0.06] hover:text-white ${
                openPopover === "lang" || language !== "auto"
                  ? "bg-white/[0.08] text-white"
                  : "text-[#9ca0a6]"
              }`}
              aria-label="Reply language"
              title="Reply language"
            >
              <span className="inline-flex h-[15px] w-[15px] items-center justify-center rounded-[3px] border border-current text-[10px] font-bold leading-none">
                T
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setOpenPopover((prev) => (prev === "style" ? null : "style"))
              }
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-white/[0.06] hover:text-white ${
                openPopover === "style" || responseStyle !== "balanced"
                  ? "bg-white/[0.08] text-white"
                  : "text-[#9ca0a6]"
              }`}
              aria-label="Response style"
              title="Response style"
            >
              <SlidersHorizontal className="h-[15px] w-[15px]" />
            </button>
          </div>

          {/* Right mic + crisp white circular send button matching reference */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/[0.06] hover:text-white ${
                isListening ? "bg-white/15 text-white" : "text-[#9ca0a6]"
              }`}
              aria-label={isListening ? "Stop voice input" : "Start voice input"}
              title={isListening ? "Stop listening" : "Voice input"}
            >
              {isListening ? (
                <MicOff className="h-[16px] w-[16px]" />
              ) : (
                <Mic className="h-[16px] w-[16px]" />
              )}
            </button>

            {isLoading ? (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#111214] transition-transform hover:bg-[#e5e7eb] active:scale-95"
                aria-label="Stop generating"
                title="Stop generating"
              >
                <Square className="h-2.5 w-2.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (canSend) {
                    setOpenPopover(null);
                    onSend();
                  }
                }}
                disabled={!canSend}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#111214] transition-all hover:bg-[#e5e7eb] active:scale-95 disabled:opacity-40 disabled:hover:bg-white"
                aria-label="Send message"
                title="Send message"
              >
                <ArrowUp className="h-4 w-4 stroke-[2.5]" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
