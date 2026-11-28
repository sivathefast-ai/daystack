"use client";

import { Target } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, Input, Modal, Select } from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { getTodayIsoDate, type CurrencyCode } from "@/lib/format";
import {
  addSavingsGoal,
  logGoalContribution,
  updateSavingsGoal,
} from "../../storage/store";
import {
  COLOR_OPTIONS,
  type Account,
  type FinanceIconName,
  type SavingsGoal,
} from "../../types/finance";
import { FinanceIcon } from "../icons";

const GOAL_ICONS: FinanceIconName[] = [
  "piggy-bank",
  "plane",
  "home",
  "car",
  "graduation-cap",
  "gem",
  "heart-pulse",
  "sparkles",
  "gift",
];

interface GoalModalProps {
  open: boolean;
  editingGoal: SavingsGoal | null;
  currency: CurrencyCode;
  onClose: () => void;
}

function GoalFormFields({
  editingGoal,
  currency,
  onClose,
}: Omit<GoalModalProps, "open">) {
  const [name, setName] = useState(editingGoal?.name ?? "");
  const [targetAmount, setTargetAmount] = useState(
    editingGoal ? String(editingGoal.targetAmount) : ""
  );
  const [savedAmount, setSavedAmount] = useState(
    editingGoal ? String(editingGoal.savedAmount) : "0"
  );
  const [deadline, setDeadline] = useState(editingGoal?.deadline ?? "");
  const [color, setColor] = useState<BadgeColor>(
    editingGoal?.color ?? "success"
  );
  const [icon, setIcon] = useState<FinanceIconName>(
    editingGoal?.icon ?? "piggy-bank"
  );
  const [errors, setErrors] = useState<{ name?: string; target?: string }>({});

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsedTarget = Number(targetAmount);
    const parsedSaved = Number(savedAmount || "0");
    const nextErrors: { name?: string; target?: string } = {};

    if (!name.trim()) nextErrors.name = "Enter a goal name.";
    if (!targetAmount.trim() || !Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      nextErrors.target = "Enter a valid target amount greater than 0.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      name: name.trim(),
      targetAmount: parsedTarget,
      savedAmount: Number.isFinite(parsedSaved) ? Math.max(0, parsedSaved) : 0,
      deadline: deadline || undefined,
      color,
      icon,
    };

    if (editingGoal) {
      updateSavingsGoal(editingGoal.id, payload);
    } else {
      addSavingsGoal(payload);
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      <Input
        label="Goal Name"
        placeholder="e.g., Emergency Fund, New Laptop, Vacation"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
        }}
        destructive={Boolean(errors.name)}
        hint={errors.name}
        autoFocus
      />

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Input
          label={`Target Amount (${currency})`}
          type="number"
          step="0.01"
          min="0.01"
          placeholder="0.00"
          value={targetAmount}
          onChange={(e) => {
            setTargetAmount(e.target.value);
            if (errors.target) setErrors((p) => ({ ...p, target: undefined }));
          }}
          destructive={Boolean(errors.target)}
          hint={errors.target}
        />

        <Input
          label={`Starting / Saved Amount (${currency})`}
          type="number"
          step="0.01"
          min="0"
          value={savedAmount}
          onChange={(e) => setSavedAmount(e.target.value)}
        />
      </div>

      <Input
        label="Target Deadline (optional)"
        type="date"
        value={deadline}
        onChange={(e) => setDeadline(e.target.value)}
      />

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <div className="flex flex-col gap-[var(--spacing-xs)]">
          <span className="type-text-sm-medium text-[var(--text-secondary)]">
            Icon
          </span>
          <div className="flex flex-wrap gap-[var(--spacing-xs)]">
            {GOAL_ICONS.map((item) => (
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

        <div className="flex flex-col gap-[var(--spacing-xs)]">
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

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          {editingGoal ? "Save Goal" : "Create Goal"}
        </Button>
      </div>
    </form>
  );
}

export function GoalModal({
  open,
  editingGoal,
  currency,
  onClose,
}: GoalModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingGoal ? "Edit Savings Goal" : "Create Savings Goal"}
      description="Set a target amount, deadline, and track contributions over time."
      icon={<Target className="h-5 w-5" aria-hidden="true" />}
    >
      {open && (
        <GoalFormFields
          key={editingGoal?.id ?? "new-goal"}
          editingGoal={editingGoal}
          currency={currency}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

interface ContributeModalProps {
  goal: SavingsGoal | null;
  accounts: Account[];
  currency: CurrencyCode;
  onClose: () => void;
}

function ContributeFields({
  goal,
  accounts,
  currency,
  onClose,
}: {
  goal: SavingsGoal;
  accounts: Account[];
  currency: CurrencyCode;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [recordTx, setRecordTx] = useState(false);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [date, setDate] = useState(getTodayIsoDate());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | undefined>();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(amount);
    if (!amount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setError("Enter a valid contribution greater than 0.");
      return;
    }

    logGoalContribution(goal.id, parsed, {
      recordAccountTransaction: recordTx,
      accountId,
      date,
      note,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      <Input
        label={`Contribution Amount (${currency})`}
        type="number"
        step="0.01"
        min="0.01"
        placeholder="0.00"
        value={amount}
        onChange={(e) => {
          setAmount(e.target.value);
          if (error) setError(undefined);
        }}
        destructive={Boolean(error)}
        hint={error}
        autoFocus
      />

      <label className="flex items-start gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)] cursor-pointer">
        <input
          type="checkbox"
          checked={recordTx}
          onChange={(e) => setRecordTx(e.target.checked)}
          className="mt-1 h-4 w-4 accent-[var(--bg-brand-solid)]"
        />
        <div>
          <p className="type-text-sm-semibold text-[var(--text-primary)]">
            Also deduct from an Account
          </p>
          <p className="type-text-xs-regular text-[var(--text-tertiary)]">
            Logs a linked transaction so your account balance reflects this contribution.
          </p>
        </div>
      </label>

      {recordTx && (
        <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
          <Select
            label="Source Account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </Select>
          <Input
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      )}

      <Input
        label="Note (optional)"
        placeholder="Monthly savings transfer..."
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          Log Contribution
        </Button>
      </div>
    </form>
  );
}

export function ContributeGoalModal({
  goal,
  accounts,
  currency,
  onClose,
}: ContributeModalProps) {
  return (
    <Modal
      open={Boolean(goal)}
      onClose={onClose}
      title={goal ? `Contribute to ${goal.name}` : "Contribute to Goal"}
      description="Add progress toward your savings target."
      icon={<Target className="h-5 w-5" aria-hidden="true" />}
      maxWidthClass="max-w-[var(--width-sm)]"
    >
      {goal && (
        <ContributeFields
          key={goal.id}
          goal={goal}
          accounts={accounts}
          currency={currency}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
