"use client";

import { TrendingUp } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, Input, Modal, Select } from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { CurrencyCode } from "@/lib/format";
import {
  ASSET_KIND_META,
  COLOR_OPTIONS,
  type Asset,
  type AssetInput,
  type AssetKind,
  type FinanceIconName,
} from "../../types/finance";
import { FinanceIcon } from "../icons";

const ASSET_ICONS: FinanceIconName[] = [
  "trending-up",
  "bar-chart",
  "gem",
  "building",
  "coins",
  "piggy-bank",
  "sparkles",
];

interface AssetModalProps {
  open: boolean;
  editingAsset: Asset | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (input: AssetInput) => void;
}

function AssetFormFields({
  editingAsset,
  currency,
  onClose,
  onSave,
}: Omit<AssetModalProps, "open">) {
  const [name, setName] = useState(editingAsset?.name ?? "");
  const [kind, setKind] = useState<AssetKind>(editingAsset?.kind ?? "stocks");
  const [valuation, setValuation] = useState(
    editingAsset ? String(editingAsset.valuation) : ""
  );
  const [color, setColor] = useState<BadgeColor>(
    editingAsset?.color ?? ASSET_KIND_META.stocks.defaultColor
  );
  const [icon, setIcon] = useState<FinanceIconName>(
    editingAsset?.icon ?? ASSET_KIND_META.stocks.defaultIcon
  );
  const [notes, setNotes] = useState(editingAsset?.notes ?? "");
  const [errors, setErrors] = useState<{ name?: string; valuation?: string }>({});

  const handleKindChange = (nextKind: AssetKind) => {
    setKind(nextKind);
    if (!editingAsset) {
      setIcon(ASSET_KIND_META[nextKind].defaultIcon);
      setColor(ASSET_KIND_META[nextKind].defaultColor);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsedVal = Number(valuation);
    const nextErrors: { name?: string; valuation?: string } = {};
    if (!name.trim()) nextErrors.name = "Enter an asset name.";
    if (!valuation.trim() || !Number.isFinite(parsedVal) || parsedVal < 0) {
      nextErrors.valuation = "Enter a valid non-negative valuation.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      name: name.trim(),
      kind,
      valuation: parsedVal,
      color,
      icon,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Input
          label="Asset Name"
          placeholder="e.g., Nifty 50 Index, Gold Coins"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
          }}
          destructive={Boolean(errors.name)}
          hint={errors.name}
          autoFocus
        />
        <Select
          label="Asset Class"
          value={kind}
          onChange={(e) => handleKindChange(e.target.value as AssetKind)}
        >
          {Object.entries(ASSET_KIND_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </Select>
      </div>

      <Input
        label={`Current Valuation (${currency})`}
        type="number"
        step="0.01"
        min="0"
        placeholder="0.00"
        value={valuation}
        onChange={(e) => {
          setValuation(e.target.value);
          if (errors.valuation) setErrors((p) => ({ ...p, valuation: undefined }));
        }}
        destructive={Boolean(errors.valuation)}
        hint={errors.valuation}
      />

      <Input
        label="Notes (optional)"
        placeholder="Broker, units held, or purchase notes..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <div className="flex flex-col gap-[var(--spacing-sm)]">
          <span className="type-text-sm-medium text-[var(--text-secondary)]">
            Icon
          </span>
          <div className="flex flex-wrap gap-[var(--spacing-xs)]">
            {ASSET_ICONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setIcon(item)}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border cursor-pointer",
                  icon === item
                    ? "border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary)] text-[var(--fg-brand-primary)]"
                    : "border-[var(--border-secondary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)]"
                )}
              >
                <FinanceIcon name={item} className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-[var(--spacing-sm)]">
          <span className="type-text-sm-medium text-[var(--text-secondary)]">
            Accent Color
          </span>
          <div className="flex flex-wrap gap-[var(--spacing-xs)]">
            {COLOR_OPTIONS.slice(0, 8).map((opt) => (
              <button
                key={opt.color}
                type="button"
                onClick={() => setColor(opt.color)}
                aria-label={`Color ${opt.label}`}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-[var(--radius-full)] border cursor-pointer",
                  color === opt.color
                    ? "border-[var(--border-brand-solid)] ring-2 ring-[var(--border-brand)]"
                    : "border-[var(--border-secondary)]"
                )}
                style={{ backgroundColor: "var(--bg-primary)" }}
              >
                <span
                  className="h-4 w-4 rounded-[var(--radius-full)]"
                  style={{ backgroundColor: opt.barColorVar }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-2xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          {editingAsset ? "Save Asset" : "Add Asset"}
        </Button>
      </div>
    </form>
  );
}

export function AssetModal({
  open,
  editingAsset,
  currency,
  onClose,
  onSave,
}: AssetModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingAsset ? "Edit Asset" : "Add Non-Cash Asset"}
      description="Track stocks, mutual funds, gold, real estate, or other asset valuations."
      icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
    >
      {open && (
        <AssetFormFields
          key={editingAsset?.id ?? "new-asset"}
          editingAsset={editingAsset}
          currency={currency}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
