export interface MarkdownStats {
  words: number;
  characters: number;
  readingMinutes: number;
}

export function computeMarkdownStats(text: string): MarkdownStats {
  const trimmed = text.trim();
  const characters = text.length;
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));
  return { words, characters, readingMinutes };
}

export function extractMarkdownExcerpt(content: string, maxLen = 140): string {
  const cleaned = content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^- \[[ xX]\]\s*/gm, "")
    .replace(/^[-*+]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/\|/g, " ")
    .replace(/[*_~`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Empty note";
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen).trim()}…` : cleaned;
}

export function normalizeTagInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export type CalloutKind = "NOTE" | "TIP" | "IMPORTANT" | "WARNING" | "CAUTION";

export type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "blockquote"; lines: string[]; calloutKind?: CalloutKind }
  | { type: "code"; language: string; code: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "checklist"; items: Array<{ text: string; checked: boolean; lineIndex: number }> }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "image"; alt: string; src: string }
  | { type: "hr" };

export function toggleMarkdownChecklistLine(
  markdown: string,
  lineIndex: number
): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  if (lineIndex < 0 || lineIndex >= lines.length) return markdown;
  lines[lineIndex] = lines[lineIndex].replace(
    /^(\s*[-*+]\s+\[)([ xX])(\]\s*.*)$/,
    (_, prefix: string, check: string, suffix: string) =>
      `${prefix}${check.toLowerCase() === "x" ? " " : "x"}${suffix}`
  );
  return lines.join("\n");
}

function parseTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(trimmed);
}

/**
 * Clean deterministic line-based Markdown block parser supporting headings,
 * fenced code blocks, tables, blockquotes, lists, checklists, and dividers.
 */
export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", language, code: codeLines.join("\n") });
      continue;
    }

    // Standalone Image line: ![alt](src)
    const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (imgMatch) {
      blocks.push({
        type: "image",
        alt: imgMatch[1].trim() || "Embedded image",
        src: imgMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(---|\*\*\*|___)$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Headings H1 - H3
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3;
      blocks.push({ type: "heading", level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    // Blockquote / Callout
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      let calloutKind: CalloutKind | undefined;
      const first = quoteLines[0] ?? "";
      const calloutMatch = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/.exec(
        first.trim()
      );
      if (calloutMatch) {
        calloutKind = calloutMatch[1] as CalloutKind;
        if (calloutMatch[2]) {
          quoteLines[0] = calloutMatch[2];
        } else if (quoteLines.length > 1) {
          quoteLines.shift();
        } else {
          quoteLines[0] = "";
        }
      }
      blocks.push({ type: "blockquote", lines: quoteLines, calloutKind });
      continue;
    }

    // Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableCells(line);
      const rows: string[][] = [];
      i += 2;
      while (
        i < lines.length &&
        lines[i].trim().includes("|") &&
        lines[i].trim() !== ""
      ) {
        rows.push(parseTableCells(lines[i]));
        i += 1;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Checklist items: - [ ] or - [x]
    if (/^[-*+]\s+\[[ xX]\]\s*/.test(trimmed)) {
      const items: Array<{ text: string; checked: boolean; lineIndex: number }> = [];
      while (
        i < lines.length &&
        /^[-*+]\s+\[[ xX]\]\s*/.test(lines[i].trim())
      ) {
        const m = /^[-*+]\s+\[([ xX])\]\s*(.*)$/.exec(lines[i].trim());
        if (m) {
          items.push({
            checked: m[1].toLowerCase() === "x",
            text: m[2],
            lineIndex: i,
          });
        }
        i += 1;
      }
      blocks.push({ type: "checklist", items });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (
        i < lines.length &&
        /^[-*+]\s+/.test(lines[i].trim()) &&
        !/^[-*+]\s+\[[ xX]\]/.test(lines[i].trim())
      ) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (coalesce contiguous plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const curr = lines[i].trim();
      if (
        !curr ||
        curr.startsWith("```") ||
        /^!\[([^\]]*)\]\(([^)]+)\)$/.test(curr) ||
        /^(---|\*\*\*|___)$/.test(curr) ||
        /^#{1,3}\s+/.test(curr) ||
        curr.startsWith(">") ||
        /^[-*+]\s+/.test(curr) ||
        /^\d+\.\s+/.test(curr) ||
        (lines[i].includes("|") &&
          i + 1 < lines.length &&
          isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: "paragraph", text: paraLines.join(" ") });
  }

  return blocks;
}
