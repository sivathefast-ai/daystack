"use client";

import { cn } from "@/lib/cn";
import type { MuscleGroup } from "../../types/fitness";
import type { MuscleRecoveryState, RecoveryStatus } from "../../utils/recovery";

function getStatusColors(status: RecoveryStatus): {
  fill: string;
  stroke: string;
} {
  switch (status) {
    case "fatigued":
      return {
        fill: "var(--utility-error-500)",
        stroke: "var(--utility-error-700)",
      };
    case "recovering":
      return {
        fill: "var(--utility-warning-500)",
        stroke: "var(--utility-warning-700)",
      };
    case "ready_soon":
      return {
        fill: "var(--utility-blue-500)",
        stroke: "var(--utility-blue-700)",
      };
    case "ready":
      return {
        fill: "var(--utility-success-500)",
        stroke: "var(--utility-success-700)",
      };
    case "fresh":
    default:
      return {
        fill: "var(--bg-tertiary)",
        stroke: "var(--border-primary)",
      };
  }
}

interface MuscleRegionProps {
  muscle: MuscleGroup;
  recoveryMap: Partial<Record<MuscleGroup, MuscleRecoveryState>>;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle?: (muscle: MuscleGroup) => void;
  interactive?: boolean;
  children: React.ReactNode;
}

function MuscleRegion({
  muscle,
  recoveryMap,
  selectedMuscle,
  onSelectMuscle,
  interactive = true,
  children,
}: MuscleRegionProps) {
  const info = recoveryMap[muscle];
  const status: RecoveryStatus = info?.status ?? "fresh";
  const colors = getStatusColors(status);
  const isSelected = selectedMuscle === muscle;

  return (
    <g
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={
        info
          ? `${muscle}: ${info.recoveryPct}% recovered (${info.status})`
          : muscle
      }
      onClick={interactive && onSelectMuscle ? () => onSelectMuscle(muscle) : undefined}
      onKeyDown={
        interactive && onSelectMuscle
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectMuscle(muscle);
              }
            }
          : undefined
      }
      className={cn(
        "transition-opacity duration-200",
        interactive && "cursor-pointer hover:opacity-85 focus:outline-none"
      )}
      style={{
        fill: colors.fill,
        stroke: isSelected ? "var(--fg-brand-primary)" : colors.stroke,
        strokeWidth: isSelected ? 2.5 : 1.35,
      }}
    >
      <title>
        {info
          ? `${muscle} — ${info.recoveryPct}% recovered`
          : muscle}
      </title>
      {children}
    </g>
  );
}

/**
 * Clean, responsive inline Front & Back anatomical SVG diagram.
 * Works 100% offline using semantic CSS tokens.
 */
export function MuscleBodyDiagram({
  view,
  recoveryMap,
  selectedMuscle,
  onSelectMuscle,
  compact = false,
}: {
  view: "front" | "back";
  recoveryMap: Partial<Record<MuscleGroup, MuscleRecoveryState>>;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle?: (muscle: MuscleGroup) => void;
  compact?: boolean;
}) {
  const interactive = Boolean(onSelectMuscle) && !compact;

  if (view === "front") {
    return (
      <svg
        viewBox="0 0 220 400"
        className={cn("mx-auto select-none", compact ? "h-24 w-auto" : "h-[330px] w-auto sm:h-[360px]")}
        role="img"
        aria-label="Front anatomical muscle diagram"
      >
        {/* Silhouette Head & Base Frame */}
        <circle
          cx="110"
          cy="30"
          r="20"
          fill="var(--bg-secondary)"
          stroke="var(--border-secondary)"
          strokeWidth="1.5"
        />
        {/* Hands & Feet neutral guides */}
        <ellipse cx="32" cy="206" rx="7" ry="11" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />
        <ellipse cx="188" cy="206" rx="7" ry="11" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />
        <ellipse cx="86" cy="382" rx="11" ry="7" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />
        <ellipse cx="134" cy="382" rx="11" ry="7" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />

        {/* Neck */}
        <MuscleRegion muscle="Neck" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
          <path d="M98,50 L122,50 L126,68 L94,68 Z" />
        </MuscleRegion>

        {/* Shoulders (Front/Side Delts) */}
        <MuscleRegion muscle="Shoulders" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
          <path d="M92,68 L62,74 Q50,80 51,100 L66,104 L74,84 Z" />
          <path d="M128,68 L158,74 Q170,80 169,100 L154,104 L146,84 Z" />
        </MuscleRegion>

        {/* Chest (Pectorals) */}
        <MuscleRegion muscle="Chest" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
          <path d="M74,72 L108,74 L108,112 Q84,116 70,104 Z" />
          <path d="M146,72 L112,74 L112,112 Q136,116 150,104 Z" />
        </MuscleRegion>

        {/* Biceps */}
        <MuscleRegion muscle="Biceps" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
          <path d="M51,102 L66,105 L62,148 L45,146 Q44,124 51,102 Z" />
          <path d="M169,102 L154,105 L158,148 L175,146 Q176,124 169,102 Z" />
        </MuscleRegion>

        {/* Forearms */}
        <MuscleRegion muscle="Forearms" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
          <path d="M44,150 L60,152 L42,195 L30,192 Z" />
          <path d="M176,150 L160,152 L178,195 L190,192 Z" />
        </MuscleRegion>

        {/* Core (Abs & Obliques) */}
        <MuscleRegion muscle="Core" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
          <rect x="92" y="116" width="16" height="16" rx="3" />
          <rect x="112" y="116" width="16" height="16" rx="3" />
          <rect x="92" y="135" width="16" height="16" rx="3" />
          <rect x="112" y="135" width="16" height="16" rx="3" />
          <rect x="93" y="154" width="15" height="16" rx="3" />
          <rect x="112" y="154" width="15" height="16" rx="3" />
          <path d="M93,173 L127,173 L121,196 L99,196 Z" />
          {/* Obliques */}
          <path d="M74,114 L89,118 L89,184 L78,176 Z" />
          <path d="M146,114 L131,118 L131,184 L142,176 Z" />
        </MuscleRegion>

        {/* Quads */}
        <MuscleRegion muscle="Quads" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
          <path d="M74,196 L106,200 L102,288 L78,286 Q68,242 74,196 Z" />
          <path d="M146,196 L114,200 L118,288 L142,286 Q152,242 146,196 Z" />
        </MuscleRegion>

        {/* Knees neutral */}
        <ellipse cx="90" cy="296" rx="10" ry="7" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />
        <ellipse cx="130" cy="296" rx="10" ry="7" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />

        {/* Calves (anterior lower leg) */}
        <MuscleRegion muscle="Calves" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
          <path d="M79,306 L100,306 L95,372 L81,372 Q75,338 79,306 Z" />
          <path d="M141,306 L120,306 L125,372 L139,372 Q145,338 141,306 Z" />
        </MuscleRegion>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 220 400"
      className={cn("mx-auto select-none", compact ? "h-24 w-auto" : "h-[330px] w-auto sm:h-[360px]")}
      role="img"
      aria-label="Back anatomical muscle diagram"
    >
      {/* Head */}
      <circle
        cx="110"
        cy="30"
        r="20"
        fill="var(--bg-secondary)"
        stroke="var(--border-secondary)"
        strokeWidth="1.5"
      />
      {/* Hands & Feet */}
      <ellipse cx="32" cy="206" rx="7" ry="11" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />
      <ellipse cx="188" cy="206" rx="7" ry="11" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />
      <ellipse cx="86" cy="382" rx="11" ry="7" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />
      <ellipse cx="134" cy="382" rx="11" ry="7" fill="var(--bg-secondary)" stroke="var(--border-secondary)" strokeWidth="1.2" />

      {/* Upper Neck */}
      <MuscleRegion muscle="Neck" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
        <path d="M98,49 L122,49 L126,64 L94,64 Z" />
      </MuscleRegion>

      {/* Rear Delts (Shoulders) */}
      <MuscleRegion muscle="Shoulders" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
        <path d="M84,66 L58,74 Q49,82 51,100 L66,104 L74,84 Z" />
        <path d="M136,66 L162,74 Q171,82 169,100 L154,104 L146,84 Z" />
      </MuscleRegion>

      {/* Back (Traps + Lats + Erectors) */}
      <MuscleRegion muscle="Back" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
        {/* Traps */}
        <path d="M94,64 L126,64 L142,84 L110,118 L78,84 Z" />
        {/* Lats */}
        <path d="M74,88 L108,120 L106,166 L82,158 Q68,128 74,88 Z" />
        <path d="M146,88 L112,120 L114,166 L138,158 Q152,128 146,88 Z" />
        {/* Lower Back / Erectors */}
        <path d="M92,158 L128,158 L124,188 L96,188 Z" />
      </MuscleRegion>

      {/* Triceps */}
      <MuscleRegion muscle="Triceps" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
        <path d="M51,102 L66,105 L61,148 L45,146 Q43,124 51,102 Z" />
        <path d="M169,102 L154,105 L159,148 L175,146 Q177,124 169,102 Z" />
      </MuscleRegion>

      {/* Forearms */}
      <MuscleRegion muscle="Forearms" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
        <path d="M44,150 L60,152 L42,195 L30,192 Z" />
        <path d="M176,150 L160,152 L178,195 L190,192 Z" />
      </MuscleRegion>

      {/* Glutes */}
      <MuscleRegion muscle="Glutes" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
        <path d="M76,188 L109,190 L108,228 Q82,232 74,212 Z" />
        <path d="M144,188 L111,190 L112,228 Q138,232 146,212 Z" />
      </MuscleRegion>

      {/* Hamstrings */}
      <MuscleRegion muscle="Hamstrings" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
        <path d="M76,230 L106,232 L102,294 L79,294 Q71,262 76,230 Z" />
        <path d="M144,230 L114,232 L118,294 L141,294 Q149,262 144,230 Z" />
      </MuscleRegion>

      {/* Calves (Gastrocnemius) */}
      <MuscleRegion muscle="Calves" recoveryMap={recoveryMap} selectedMuscle={selectedMuscle} onSelectMuscle={onSelectMuscle} interactive={interactive}>
        <path d="M79,302 L101,302 L96,372 L81,372 Q72,334 79,302 Z" />
        <path d="M141,302 L119,302 L124,372 L139,372 Q148,334 141,302 Z" />
      </MuscleRegion>
    </svg>
  );
}

/**
 * Compact dual Front + Back preview used inside Calendar Timeline workout event cards.
 */
export function MiniMusclePreview({
  trainedMuscles,
}: {
  trainedMuscles: Array<{ muscle: MuscleGroup; status: RecoveryStatus }>;
}) {
  const miniMap: Partial<Record<MuscleGroup, MuscleRecoveryState>> = {};
  for (const item of trainedMuscles) {
    miniMap[item.muscle] = {
      muscle: item.muscle,
      recoveryPct: item.status === "ready" ? 100 : item.status === "recovering" ? 65 : 20,
      status: item.status,
      elapsedMs: 0,
      remainingMs: 0,
      totalWindowHours: 48,
      lastTrainedAt: null,
      readyAt: null,
      directSets: 1,
      secondarySets: 0,
      totalVolume: 0,
      contributions: [],
    };
  }

  return (
    <div className="inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-sm)] py-[var(--spacing-xs)]">
      <MuscleBodyDiagram view="front" recoveryMap={miniMap} compact />
      <MuscleBodyDiagram view="back" recoveryMap={miniMap} compact />
    </div>
  );
}
