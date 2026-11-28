"use client";

import { ExternalLink, Network, ZoomIn, ZoomOut } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, EmptyState, Select } from "@/components/ui";
import type { NoteFolder, NoteItem } from "../../types/notes";
import {
  extractWikiLinkTargets,
  findNoteByWikiTitle,
} from "../../utils/links";
import { extractMarkdownExcerpt } from "../../utils/markdown";

interface KnowledgeGraphViewProps {
  notes: NoteItem[];
  folders: NoteFolder[];
  onOpenNoteInEditor: (noteId: string) => void;
}

interface GraphNode {
  note: NoteItem;
  x: number;
  y: number;
  degree: number;
  colorCss: string;
}

interface GraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  kind: "wiki" | "tag";
}

const FOLDER_STROKE_CSS: Record<string, string> = {
  brand: "var(--utility-brand-500)",
  blue: "var(--utility-blue-500)",
  indigo: "var(--utility-indigo-500)",
  purple: "var(--utility-purple-500)",
  pink: "var(--utility-pink-500)",
  success: "var(--utility-success-500)",
  warning: "var(--utility-warning-500)",
  gray: "var(--utility-gray-500)",
};

export function KnowledgeGraphView({
  notes,
  folders,
  onOpenNoteInEditor,
}: KnowledgeGraphViewProps) {
  const [folderFilter, setFolderFilter] = useState<string>("all");
  const [showTagLinks, setShowTagLinks] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);

  const folderMap = useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  const activeNotes = useMemo(
    () =>
      notes.filter((n) => {
        if (n.trashed) return false;
        if (folderFilter !== "all" && n.folderId !== folderFilter) return false;
        return true;
      }),
    [notes, folderFilter]
  );

  const graph = useMemo(() => {
    const width = 820;
    const height = 460;
    const cx = width / 2;
    const cy = height / 2;

    const edges: GraphEdge[] = [];
    const seenEdges = new Set<string>();
    const activeIds = new Set(activeNotes.map((n) => n.id));
    const degreeMap = new Map<string, number>();

    // Wiki link edges
    for (const src of activeNotes) {
      const refs = extractWikiLinkTargets(src.content);
      for (const r of refs) {
        const target = findNoteByWikiTitle(activeNotes, r.rawTitle);
        if (target && target.id !== src.id && activeIds.has(target.id)) {
          const edgeKey = `wiki:${src.id}->${target.id}`;
          if (!seenEdges.has(edgeKey)) {
            seenEdges.add(edgeKey);
            edges.push({
              id: edgeKey,
              sourceId: src.id,
              targetId: target.id,
              kind: "wiki",
            });
            degreeMap.set(src.id, (degreeMap.get(src.id) ?? 0) + 1);
            degreeMap.set(target.id, (degreeMap.get(target.id) ?? 0) + 1);
          }
        }
      }
    }

    // Shared tag edges (when enabled)
    if (showTagLinks) {
      for (let i = 0; i < activeNotes.length; i++) {
        for (let j = i + 1; j < activeNotes.length; j++) {
          const a = activeNotes[i];
          const b = activeNotes[j];
          const sharesTag = a.tags.some((t) => b.tags.includes(t));
          if (sharesTag) {
            const pairKey = `tag:${a.id}-${b.id}`;
            if (!seenEdges.has(pairKey)) {
              seenEdges.add(pairKey);
              edges.push({
                id: pairKey,
                sourceId: a.id,
                targetId: b.id,
                kind: "tag",
              });
              degreeMap.set(a.id, (degreeMap.get(a.id) ?? 0) + 1);
              degreeMap.set(b.id, (degreeMap.get(b.id) ?? 0) + 1);
            }
          }
        }
      }
    }

    // Deterministic circular placement + 16 gentle spring-layout relaxation passes
    const nCount = Math.max(1, activeNotes.length);
    const baseRadius = Math.min(width, height) * 0.34;
    const positions = activeNotes.map((note, idx) => {
      const angle = (2 * Math.PI * idx) / nCount - Math.PI / 2;
      return {
        id: note.id,
        x: cx + Math.cos(angle) * (nCount === 1 ? 0 : baseRadius),
        y: cy + Math.sin(angle) * (nCount === 1 ? 0 : baseRadius),
      };
    });
    const posMap = new Map(positions.map((p) => [p.id, p]));

    for (let step = 0; step < 18; step++) {
      // Repulsion
      for (let i = 0; i < positions.length; i++) {
        for (let j = i + 1; j < positions.length; j++) {
          const p1 = positions[i];
          const p2 = positions[j];
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const dist = Math.max(24, Math.hypot(dx, dy));
          const push = (4200 / (dist * dist)) * 0.5;
          const fx = (dx / dist) * push;
          const fy = (dy / dist) * push;
          p1.x -= fx;
          p1.y -= fy;
          p2.x += fx;
          p2.y += fy;
        }
      }
      // Edge attraction
      for (const e of edges) {
        const p1 = posMap.get(e.sourceId);
        const p2 = posMap.get(e.targetId);
        if (!p1 || !p2) continue;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const pull = e.kind === "wiki" ? 0.06 : 0.025;
        p1.x += dx * pull;
        p1.y += dy * pull;
        p2.x -= dx * pull;
        p2.y -= dy * pull;
      }
      // Soft center gravity & bounds clamp
      for (const p of positions) {
        p.x = Math.max(70, Math.min(width - 70, p.x + (cx - p.x) * 0.04));
        p.y = Math.max(55, Math.min(height - 55, p.y + (cy - p.y) * 0.04));
      }
    }

    const nodes: GraphNode[] = activeNotes.map((note) => {
      const p = posMap.get(note.id)!;
      const f = folderMap.get(note.folderId);
      return {
        note,
        x: p.x,
        y: p.y,
        degree: degreeMap.get(note.id) ?? 0,
        colorCss:
          FOLDER_STROKE_CSS[f?.color ?? "brand"] ?? "var(--utility-brand-500)",
      };
    });

    return { width, height, nodes, edges };
  }, [activeNotes, showTagLinks, folderMap]);

  const nodeMap = useMemo(
    () => new Map(graph.nodes.map((n) => [n.note.id, n])),
    [graph.nodes]
  );

  const selectedNode = focusedNodeId
    ? nodeMap.get(focusedNodeId) ?? graph.nodes[0] ?? null
    : graph.nodes[0] ?? null;

  return (
    <div className="space-y-[var(--spacing-lg)]">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] px-[var(--spacing-xl)] py-[var(--spacing-md)] shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            compact
            aria-label="Filter graph by folder"
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="w-44"
          >
            <option value="all">All Folders</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>

          <label className="inline-flex cursor-pointer items-center gap-2 type-text-xs-medium text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={showTagLinks}
              onChange={(e) => setShowTagLinks(e.target.checked)}
              className="h-4 w-4 accent-[var(--bg-brand-solid)]"
            />
            Show Shared Tag Links
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <Badge size="sm" color="gray">
            {graph.nodes.length} notes · {graph.edges.length} links
          </Badge>
          <Button
            size="sm"
            hierarchy="secondary-gray"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
            className="!px-2"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            hierarchy="secondary-gray"
            onClick={() => setZoom(1)}
            className="type-text-xs-medium"
          >
            {Math.round(zoom * 100)}%
          </Button>
          <Button
            size="sm"
            hierarchy="secondary-gray"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            className="!px-2"
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {graph.nodes.length === 0 ? (
        <EmptyState
          icon={<Network className="h-6 w-6" />}
          title="No notes to graph yet"
          description="Create notes or link notes with [[Note Title]] syntax to visualize your knowledge network."
        />
      ) : (
        <div className="grid grid-cols-1 gap-[var(--spacing-lg)] lg:grid-cols-12">
          {/* Interactive SVG Canvas */}
          <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-2 shadow-[var(--shadow-xs)] lg:col-span-8">
            <svg
              viewBox={`0 0 ${graph.width} ${graph.height}`}
              className="h-[430px] w-full select-none"
            >
              <g
                transform={`translate(${(graph.width * (1 - zoom)) / 2}, ${(graph.height * (1 - zoom)) / 2}) scale(${zoom})`}
              >
                {/* Edges */}
                {graph.edges.map((e) => {
                  const s = nodeMap.get(e.sourceId);
                  const t = nodeMap.get(e.targetId);
                  if (!s || !t) return null;
                  const highlighted =
                    selectedNode &&
                    (selectedNode.note.id === s.note.id ||
                      selectedNode.note.id === t.note.id);
                  return (
                    <line
                      key={e.id}
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      stroke={
                        highlighted
                          ? "var(--utility-brand-500)"
                          : "var(--border-primary)"
                      }
                      strokeWidth={e.kind === "wiki" ? 2.2 : 1.2}
                      strokeDasharray={e.kind === "tag" ? "4 4" : undefined}
                      strokeOpacity={highlighted ? 0.95 : 0.45}
                    />
                  );
                })}

                {/* Nodes */}
                {graph.nodes.map((node) => {
                  const isSelected = selectedNode?.note.id === node.note.id;
                  const r = 10 + Math.min(10, node.degree * 2);
                  const label = node.note.title.trim() || "Untitled";
                  const shortLabel =
                    label.length > 22 ? `${label.slice(0, 20)}…` : label;
                  return (
                    <g
                      key={node.note.id}
                      onClick={() => setFocusedNodeId(node.note.id)}
                      className="cursor-pointer"
                    >
                      {isSelected ? (
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={r + 6}
                          fill="none"
                          stroke="var(--utility-brand-500)"
                          strokeWidth="2"
                          strokeOpacity="0.55"
                        />
                      ) : null}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={r}
                        fill={node.colorCss}
                        stroke="var(--bg-primary)"
                        strokeWidth="2.5"
                      />
                      <text
                        x={node.x}
                        y={node.y + r + 14}
                        textAnchor="middle"
                        className="fill-[var(--text-secondary)] text-[11px] font-medium"
                      >
                        {shortLabel}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Selected Node Inspector */}
          <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)] lg:col-span-4">
            {selectedNode ? (
              <div className="space-y-[var(--spacing-lg)]">
                <div>
                  <Badge
                    size="sm"
                    color={
                      folderMap.get(selectedNode.note.folderId)?.color ??
                      "brand"
                    }
                  >
                    {folderMap.get(selectedNode.note.folderId)?.name ??
                      "General"}
                  </Badge>
                  <h3 className="mt-2 type-text-lg-semibold text-[var(--text-primary)]">
                    {selectedNode.note.title.trim() || "Untitled Note"}
                  </h3>
                  <p className="mt-2 type-text-xs-regular text-[var(--text-tertiary)]">
                    {extractMarkdownExcerpt(selectedNode.note.content, 180)}
                  </p>
                </div>

                {selectedNode.note.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNode.note.tags.map((t) => (
                      <Badge key={t} size="sm" color="gray">
                        #{t}
                      </Badge>
                    ))}
                  </div>
                ) : null}

                <div className="rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--spacing-md)] type-text-xs-medium text-[var(--text-secondary)]">
                  Connections: {selectedNode.degree} link
                  {selectedNode.degree === 1 ? "" : "s"}
                </div>

                <Button
                  size="sm"
                  hierarchy="primary"
                  className="w-full"
                  iconLeading={<ExternalLink className="h-4 w-4" />}
                  onClick={() => onOpenNoteInEditor(selectedNode.note.id)}
                >
                  Open Note in Editor
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
