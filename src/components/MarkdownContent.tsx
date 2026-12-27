import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

interface CodeBlockProps {
  language: string;
  code: string;
}

function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
      } else {
        const el = document.createElement("textarea");
        el.value = code;
        el.setAttribute("readonly", "");
        el.className = "fixed left-[-9999px] top-0 opacity-0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors gracefully
    }
  };

  return (
    <div
      dir="ltr"
      className="my-3.5 overflow-hidden rounded-xl border border-[#2f3136] bg-[#141517] text-left"
    >
      <div className="flex items-center justify-between border-b border-[#2a2c30] bg-[#1e1f22] px-3.5 py-2">
        <span className="font-mono text-xs text-[#9ca0a6]">
          {language || "text"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-[#a1a5aa] transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 whitespace-nowrap shrink-0"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-white" />
              <span className="text-white">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-[#e5e7eb]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex =
    /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|\[[^\]]+\]\([^)\s]+\)|\*[^*\n]+\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded-md border border-[#303237] bg-[#25262a] px-1.5 py-0.5 font-mono text-[0.86em] text-[#f3f4f6]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith("**") && token.endsWith("**")) ||
      (token.startsWith("__") && token.endsWith("__"))
    ) {
      nodes.push(
        <strong key={key} className="font-semibold text-white">
          {renderInline(token.slice(2, -2), `${key}-b`)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key} className="italic text-[#e5e7eb]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white underline decoration-[#6e7279] underline-offset-3 transition-colors hover:decoration-white"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

interface MarkdownContentProps {
  content: string;
}

export function MarkdownContent({ content }: MarkdownContentProps) {
  const blocks: ReactNode[] = [];
  const lines = content.split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    const fenceMatch = /^```(\w*)\s*$/.exec(line.trim());
    if (fenceMatch) {
      const lang = fenceMatch[1];
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <CodeBlock key={`code-${blocks.length}`} language={lang} code={codeLines.join("\n")} />
      );
      continue;
    }

    if (line.trim() === "") {
      i++;
      continue;
    }

    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      lines[i + 1].includes("|") &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const key = `tbl-${blocks.length}`;
      blocks.push(
        <div key={key} className="my-3.5 overflow-x-auto rounded-xl border border-[#2f3136]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#2a2c30] bg-[#222326]">
                {headers.map((h, hi) => (
                  <th
                    key={`${key}-h-${hi}`}
                    className="px-3.5 py-2.5 font-semibold text-white whitespace-nowrap"
                  >
                    {renderInline(h, `${key}-h-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2c30] bg-[#17181a]">
              {rows.map((row, ri) => (
                <tr key={`${key}-r-${ri}`} className="transition-colors hover:bg-[#1f2023]">
                  {headers.map((_, ci) => (
                    <td
                      key={`${key}-c-${ri}-${ci}`}
                      className="px-3.5 py-2.5 text-[#e5e7eb] tabular-nums"
                    >
                      {renderInline(row[ci] ?? "", `${key}-c-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const key = `h-${blocks.length}`;
      if (level <= 2) {
        blocks.push(
          <h3 key={key} className="font-display mt-5 mb-2 text-[17px] font-semibold text-white first:mt-0">
            {renderInline(text, key)}
          </h3>
        );
      } else {
        blocks.push(
          <h4 key={key} className="font-display mt-4 mb-1.5 text-[15px] font-semibold text-white first:mt-0">
            {renderInline(text, key)}
          </h4>
        );
      }
      i++;
      continue;
    }

    if (line.trimStart().startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith("> ")) {
        quoteLines.push(lines[i].trimStart().slice(2));
        i++;
      }
      const key = `q-${blocks.length}`;
      blocks.push(
        <blockquote
          key={key}
          className="my-3 rounded-lg border border-[#303237] bg-[#222326] px-4 py-2.5 text-[14.5px] text-[#d4d6da]"
        >
          {quoteLines.map((qLine, qi) => (
            <p key={`${key}-${qi}`} className="leading-relaxed">
              {renderInline(qLine, `${key}-${qi}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      const key = `ul-${blocks.length}`;
      blocks.push(
        <ul key={key} className="my-2.5 space-y-1.5 pl-5 list-disc marker:text-[#8e9297]">
          {items.map((item, idx) => (
            <li key={`${key}-${idx}`} className="leading-[1.7] text-[#eceef0]">
              {renderInline(item, `${key}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      const key = `ol-${blocks.length}`;
      blocks.push(
        <ol
          key={key}
          className="my-2.5 space-y-1.5 pl-5 list-decimal marker:text-[#8e9297] marker:tabular-nums"
        >
          {items.map((item, idx) => (
            <li key={`${key}-${idx}`} className="leading-[1.7] text-[#eceef0]">
              {renderInline(item, `${key}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(<hr key={`hr-${blocks.length}`} className="my-4 border-[#2e3035]" />);
      i++;
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !lines[i].trimStart().startsWith("> ") &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim()) &&
      !(lines[i].includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    const key = `p-${blocks.length}`;
    blocks.push(
      <p key={key} className="my-2.5 leading-[1.7] text-[#eceef0] first:mt-0 last:mb-0">
        {paraLines.map((pLine, pi) => (
          <span key={`${key}-${pi}`}>
            {renderInline(pLine, `${key}-${pi}`)}
            {pi < paraLines.length - 1 && <br />}
          </span>
        ))}
      </p>
    );
  }

  return (
    <div dir="auto" className="space-y-1 text-[14.5px] break-words">
      {blocks}
    </div>
  );
}
