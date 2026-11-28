"use client";

import { PiggyBank } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge, Button, Input, Modal, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { getTodayIsoDate, type CurrencyCode } from "@/lib/format";
import { addBudgetItem, updateBudgetItem } from "../../storage/store";
import type {
  BudgetItem,
  BudgetPeriod,
  FinanceCategory,
} from "../../types/finance";
import { FinanceIcon } from "../icons";

interface BudgetModalProps {
  open: boolean;
  editingBudget: BudgetItem | null;
  categories: FinanceCategory[];
  currency: CurrencyCode;
  onClose: () => void;
}

function BudgetFormFields({
  editingBudget,
  categories,
  currency,
  onClose,
}: Omit<BudgetModalProps, "open">) {
  const expenseCategories = categories.filter((c) => c.kind === "expense");
  const today = getTodayIsoDate();

  const [name, setName] = useState(editingBudget?.name ?? "");
  const [amount, setAmount] = useState(
    editingBudget ? String(editingBudget.amount) : ""
  );
  const [period, setPeriod] = useState<BudgetPeriod>(
    editingBudget?.period ?? "monthly"
  );
  const [categoryIds, setCategoryIds] = useState<string[]>(
    editingBudget?.categoryIds ??
      (expenseCategories[0] ? [expenseCategories[0].id] : [])
  );
  const [rolloverEnabled, setRolloverEnabled] = useState(
    editingBudget?.rolloverEnabled ?? false
  );
  const [startDate, setStartDate] = useState(editingBudget?.startDate ?? today);
  const [endDate, setEndDate] = useState(editingBudget?.endDate ?? today);
  const [errors, setErrors] = useState<{
    name?: string;
    amount?: string;
    categories?: string;
  }>({});

  const toggleCategory = (id: string) => {
    setCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (errors.categories) {
      setErrors((prev) => ({ ...prev, categories: undefined }));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsedAmount = Number(amount);
    const nextErrors: { name?: string; amount?: string; categories?: string } =
      {};

    if (!name.trim()) nextErrors.name = "Enter a budget name.";
    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = "Enter a valid budget limit greater than 0.";
    }
    if (categoryIds.length === 0) {
      nextErrors.categories = "Select at least one category.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      name: name.trim(),
      amount: parsedAmount,
      period,
      categoryIds,
      rolloverEnabled,
      startDate: period === "custom" ? startDate : undefined,
      endDate: period === "custom" ? endDate : undefined,
    };

    if (editingBudget) {
      updateBudgetItem(editingBudget.id, payload);
    } else {
      addBudgetItem(payload);
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      <Input
        label="Budget Name"
        placeholder="e.g., Dining Out, Monthly Essentials"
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
          label={`Budget Limit (${currency})`}
          type="number"
          step="0.01"
          min="0.01"
          placeholder="0.00"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            if (errors.amount) setErrors((p) => ({ ...p, amount: undefined }));
          }}
          destructive={Boolean(errors.amount)}
          hint={errors.amount}
        />

        <Select
          label="Budget Period"
          value={period}
          onChange={(e) => setPeriod(e.target.value as BudgetPeriod)}
        >
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
          <option value="custom">Custom Range</option>
        </Select>
      </div>

      {period === "custom" && (
        <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
          <Input
            label="Start Date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="End Date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      )}

      {/* Multi-category selector */}
      <div className="flex flex-col gap-[var(--spacing-md)]">
        <div className="flex items-center justify-between">
          <span className="type-text-sm-medium text-[var(--text-secondary)]">
            Covered Categories ({categoryIds.length} selected)
          </span>
          <div className="flex gap-[var(--spacing-md)]">
            <button
              type="button"
              onClick={() =>
                setCategoryIds(expenseCategories.map((c) => c.id))
              }
              className="type-text-xs-medium text-[var(--text-brand-secondary)] hover:underline cursor-pointer"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={() => setCategoryIds([])}
              className="type-text-xs-medium text-[var(--text-tertiary)] hover:underline cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-[var(--spacing-xs)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
          {expenseCategories.map((cat) => {
            const selected = categoryIds.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => toggleCategory(cat.id)}
                className={cn(
                  "rounded-[var(--radius-full)] border px-[var(--spacing-xs)] py-[var(--spacing-xxs)] transition-all cursor-pointer",
                  selected
                    ? "border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary)]"
                    : "border-transparent opacity-70 hover:opacity-100"
                )}
              >
                <Badge
                  size="sm"
                  color={cat.badgeColor}
                  iconLeading={<FinanceIcon name={cat.icon} className="h-3 w-3" />}
                >
                  {cat.label}
                </Badge>
              </button>
            );
          })}
        </div>
        {errors.categories && (
          <p className="type-text-sm-regular text-[var(--text-error-primary)]">
            {errors.categories}
          </p>
        )}
      </div>

      {/* Budget Rollover */}
      {period !== "custom" && (
        <label className="flex items-start gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)] cursor-pointer">
          <input
            type="checkbox"
            checked={rolloverEnabled}
            onChange={(e) => setRolloverEnabled(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[var(--bg-brand-solid)]"
          />
          <div>
            <p className="type-text-sm-semibold text-[var(--text-primary)]">
              Enable Budget Rollover
            </p>
            <p className="type-text-xs-regular text-[var(--text-tertiary)]">
              Carry unused surplus or overspent deficit from the previous period into this period&apos;s effective limit.
            </p>
          </div>
        </label>
      )}

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          {editingBudget ? "Save Budget" : "Create Budget"}
        </Button>
      </div>
    </form>
  );
}

export function BudgetModal({
  open,
  editingBudget,
  categories,
  currency,
  onClose,
}: BudgetModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingBudget ? "Edit Budget" : "Create Budget"}
      description="Track single or multi-category spending limits with optional period rollover."
      icon={<PiggyBank className="h-5 w-5" aria-hidden="true" />}
      maxWidthClass="max-w-[var(--width-md)]"
    >
      {open && (
        <BudgetFormFields
          key={editingBudget?.id ?? "new-budget"}
          editingBudget={editingBudget}
          categories={categories}
          currency={currency}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
