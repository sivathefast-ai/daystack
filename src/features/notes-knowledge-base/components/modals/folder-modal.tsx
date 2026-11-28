"use client";

import { useState } from "react";
import { Button, Input, Modal, Select } from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import type { NoteFolder } from "../../types/notes";

interface FolderModalProps {
  open: boolean;
  folder: NoteFolder | null;
  allFolders: NoteFolder[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    name: string;
    color: BadgeColor;
    parentId: string | null;
  }) => void;
}

const FOLDER_COLORS: Array<{ value: BadgeColor; label: string }> = [
  { value: "brand", label: "Indigo Brand" },
  { value: "blue", label: "Sky Blue" },
  { value: "indigo", label: "Indigo" },
  { value: "purple", label: "Purple" },
  { value: "pink", label: "Rose Pink" },
  { value: "success", label: "Emerald Green" },
  { value: "warning", label: "Amber Gold" },
  { value: "gray", label: "Neutral Slate" },
];

export function FolderModal({
  open,
  folder,
  allFolders,
  onClose,
  onSave,
}: FolderModalProps) {
  const [name, setName] = useState(folder?.name ?? "");
  const [color, setColor] = useState<BadgeColor>(folder?.color ?? "brand");
  const [parentId, setParentId] = useState<string>(folder?.parentId ?? "");

  const eligibleParents = allFolders.filter(
    (f) => f.id !== folder?.id && !f.parentId
  );

  function handleSubmit() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({
      id: folder?.id,
      name: trimmed,
      color,
      parentId: parentId || null,
    });
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={folder ? "Edit Notebook / Folder" : "New Notebook / Folder"}
      description="Group related notes cleanly with optional sub-folder nesting and color coding."
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button size="sm" hierarchy="secondary-gray" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            hierarchy="primary"
            disabled={!name.trim()}
            onClick={handleSubmit}
          >
            {folder ? "Save Folder" : "Create Folder"}
          </Button>
        </>
      }
    >
      <div className="space-y-[var(--spacing-lg)]">
        <Input
          label="Folder Name"
          placeholder="e.g., Reading Notes, Architecture"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="grid grid-cols-1 gap-[var(--spacing-md)] sm:grid-cols-2">
          <Select
            label="Color Accent"
            value={color}
            onChange={(e) => setColor(e.target.value as BadgeColor)}
          >
            {FOLDER_COLORS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>

          <Select
            label="Parent Folder (optional)"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
          >
            <option value="">Top-Level Notebook</option>
            {eligibleParents.map((p) => (
              <option key={p.id} value={p.id}>
                Inside: {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </Modal>
  );
}
