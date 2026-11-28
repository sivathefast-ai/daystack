"use client";

import { Landmark } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, Input, Modal, Select } from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { SUPPORTED_CURRENCIES, type CurrencyCode } from "@/lib/format";
import {
  ACCOUNT_KIND_META,
  COLOR_OPTIONS,
  type Account,
  type AccountInput,
  type AccountKind,
  type FinanceIconName,
} from "../../types/finance";
import { FinanceIcon } from "../icons";

const ACCOUNT_ICONS: FinanceIconName[] = [
  "landmark",
  "wallet",
  "credit-card",
  "smartphone",
  "piggy-bank",
  "briefcase",
  "dollar-sign",
];

interface AccountModalProps {
  open: boolean;
  editingAccount: Account | null;
  defaultCurrency: CurrencyCode;
  onClose: () => void;
  onSave: (input: AccountInput) => void;
}

function AccountFormFields({
  editingAccount,
  defaultCurrency,
  onClose,
  onSave,
}: Omit<AccountModalProps, "open">) {
  const [name, setName] = useState(editingAccount?.name ?? "");
  const [kind, setKind] = useState<AccountKind>(editingAccount?.kind ?? "bank");
  const [initialBalance, setInitialBalance] = useState(
    editingAccount ? String(editingAccount.initialBalance) : "0"
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    editingAccount?.currency ?? defaultCurrency
  );
  const [color, setColor] = useState<BadgeColor>(
    editingAccount?.color ?? ACCOUNT_KIND_META.bank.defaultColor
  );
  const [icon, setIcon] = useState<FinanceIconName>(
    editingAccount?.icon ?? ACCOUNT_KIND_META.bank.defaultIcon
  );
  const [institution, setInstitution] = useState(
    editingAccount?.institution ?? ""
  );
  const [includeInNetWorth, setIncludeInNetWorth] = useState(
    editingAccount?.includeInNetWorth ?? true
  );
  const [errors, setErrors] = useState<{ name?: string; balance?: string }>({});

  const handleKindChange = (nextKind: AccountKind) => {
    setKind(nextKind);
    if (!editingAccount) {
      setIcon(ACCOUNT_KIND_META[nextKind].defaultIcon);
      setColor(ACCOUNT_KIND_META[nextKind].defaultColor);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsedBalance = Number(initialBalance);
    const nextErrors: { name?: string; balance?: string } = {};
    if (!name.trim()) {
      nextErrors.name = "Enter an account name.";
    }
    if (!Number.isFinite(parsedBalance)) {
      nextErrors.balance = "Enter a valid numeric starting balance.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      name: name.trim(),
      kind,
      initialBalance: parsedBalance,
      currency,
      color,
      icon,
      institution: institution.trim() || undefined,
      includeInNetWorth,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Input
          label="Account Name"
          placeholder="e.g., HDFC Checking, Amex Gold"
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
          label="Account Type"
          value={kind}
          onChange={(e) => handleKindChange(e.target.value as AccountKind)}
        >
          {Object.entries(ACCOUNT_KIND_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Input
          label="Opening / Initial Balance"
          type="number"
          step="0.01"
          value={initialBalance}
          onChange={(e) => {
            setInitialBalance(e.target.value);
            if (errors.balance) setErrors((p) => ({ ...p, balance: undefined }));
          }}
          destructive={Boolean(errors.balance)}
          hint={errors.balance ?? "Transactions adjust current balance automatically."}
        />
        <Select
          label="Currency"
          value={currency}
          onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
        >
          {SUPPORTED_CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </Select>
      </div>

      <Input
        label="Institution / Notes (optional)"
        placeholder="e.g., Chase Bank, Apple Pay"
        value={institution}
        onChange={(e) => setInstitution(e.target.value)}
      />

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <div className="flex flex-col gap-[var(--spacing-sm)]">
          <span className="type-text-sm-medium text-[var(--text-secondary)]">
            Icon
          </span>
          <div className="flex flex-wrap gap-[var(--spacing-xs)]">
            {ACCOUNT_ICONS.map((item) => (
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

      <label className="flex items-center gap-[var(--spacing-md)] type-text-sm-medium text-[var(--text-secondary)] cursor-pointer">
        <input
          type="checkbox"
          checked={includeInNetWorth}
          onChange={(e) => setIncludeInNetWorth(e.target.checked)}
          className="h-4 w-4 rounded-[var(--radius-xs)] accent-[var(--bg-brand-solid)]"
        />
        Include this account in Net Worth calculation
      </label>

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-2xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          {editingAccount ? "Save Account" : "Create Account"}
        </Button>
      </div>
    </form>
  );
}

export function AccountModal({
  open,
  editingAccount,
  defaultCurrency,
  onClose,
  onSave,
}: AccountModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingAccount ? "Edit Account" : "Add Account"}
      description="Track Bank, Cash, Credit Card, or Digital Wallet balances automatically."
      icon={<Landmark className="h-5 w-5" aria-hidden="true" />}
    >
      {open && (
        <AccountFormFields
          key={editingAccount?.id ?? "new-account"}
          editingAccount={editingAccount}
          defaultCurrency={defaultCurrency}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
