import { memo, useState } from "react";
import { Check, Copy, Pencil, RotateCcw } from "lucide-react";
import type { ChatMessage } from "../types/chat";
import { MarkdownContent } from "./MarkdownContent";
import { NeonCodexMark } from "./NeonCodexLogo";

interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  canRegenerate?: boolean;
  onRetry?: () => void;
  onRegenerate?: () => void;
  onEditUser?: (messageId: string, newContent: string) => void;
}

export const MessageBubble = memo(function MessageBubble({
  message,
  isStreaming = false,
  canRegenerate = false,
  onRetry,
  onRegenerate,
  onEditUser,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const isUser = message.role === "user";

  const copyText = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(message.content);
      } else {
        const el = document.createElement("textarea");
        el.value = message.content;
        el.setAttribute("readonly", "");
        el.className = "fixed left-[-9999px] top-0 opacity-0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (isUser) {
    return (
      <div className="group flex justify-end animate-nc-in">
        <div className="max-w-[85%] sm:max-w-[75%]">
          {isEditing ? (
            <div className="rounded-xl border border-[#3a3d45] bg-[#25262a] p-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                dir="auto"
                className="w-full resize-none bg-transparent text-[14.5px] leading-relaxed text-white outline-none"
                autoFocus
              />
              <div className="mt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(message.content);
                    setIsEditing(false);
                  }}
                  className="rounded-md px-2.5 py-1 text-xs text-[#9ca0a6] hover:bg-white/[0.06] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = draft.trim();
                    if (trimmed && onEditUser) {
                      onEditUser(message.id, trimmed);
                    }
                    setIsEditing(false);
                  }}
                  className="rounded-md bg-white px-3 py-1 text-xs font-medium text-[#111214] hover:bg-[#e5e7eb]"
                >
                  Save & send
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#303237] bg-[#26272b] px-4 py-2.5 text-[14.5px] leading-relaxed text-[#f3f4f6]">
              <p dir="auto" className="whitespace-pre-wrap break-words">
                {message.content}
              </p>
            </div>
          )}

          {!isEditing && (
            <div className="mt-1 flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              <button
                type="button"
                onClick={copyText}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#8e9297] hover:bg-white/[0.06] hover:text-white"
                aria-label="Copy message"
                title="Copy"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-white" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              {onEditUser && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(message.content);
                    setIsEditing(true);
                  }}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#8e9297] hover:bg-white/[0.06] hover:text-white"
                  aria-label="Edit message"
                  title="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="group flex items-start gap-3 animate-nc-in">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#303237] bg-[#232427] text-white">
        <NeonCodexMark className="h-3.5 w-5" />
      </div>

      <div className="min-w-0 flex-1 pt-0.5">
        {message.error ? (
          <div className="rounded-xl border border-[#3d3f45] bg-[#232427] px-4 py-3 text-sm text-[#e5e7eb]">
            <p>{message.content}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-[#3f424a] bg-[#2d2f35] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#383b42]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Retry</span>
              </button>
            )}
          </div>
        ) : isStreaming && !message.content ? (
          <div className="flex h-6 items-center gap-1.5 py-1" aria-label="Thinking">
            <span className="nc-dot-1 h-1.5 w-1.5 rounded-full bg-[#c9cbcf]" />
            <span className="nc-dot-2 h-1.5 w-1.5 rounded-full bg-[#c9cbcf]" />
            <span className="nc-dot-3 h-1.5 w-1.5 rounded-full bg-[#c9cbcf]" />
          </div>
        ) : (
          <div className="text-[#eceef0]">
            <MarkdownContent content={message.content} />
            {isStreaming && (
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-4 w-[2px] align-middle bg-white animate-pulse"
              />
            )}
          </div>
        )}

        {!isStreaming && !message.error && message.content && (
          <div className="mt-1.5 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={copyText}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-[#8e9297] hover:bg-white/[0.06] hover:text-white"
              aria-label="Copy response"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-white" />
                  <span className="text-white">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
            {canRegenerate && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-[#8e9297] hover:bg-white/[0.06] hover:text-white"
                aria-label="Regenerate response"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
