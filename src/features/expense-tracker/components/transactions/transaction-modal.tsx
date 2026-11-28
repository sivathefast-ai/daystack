"use client";

import {
  BookmarkPlus,
  Calculator,
  Check,
  ImagePlus,
  Receipt,
  Repeat,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Badge, Button, Input, Modal, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCurrency, getTodayIsoDate } from "@/lib/format";
import {
  addTemplate,
  addTransaction,
  logGoalContribution,
  updateTransaction,
} from "../../storage/store";
import type {
  FinanceProfileData,
  Transaction,
  TransactionInput,
  TransactionTemplate,
  TransactionType,
} from "../../types/finance";
import {
  getSmartTitleSuggestions,
  type QuickAddParams,
} from "../../utils/finance";
import { evaluateMathExpression } from "../../utils/math-eval";

interface TransactionModalProps {
  open: boolean;
  editingTransaction: Transaction | null;
  quickAddPreset?: QuickAddParams | null;
  data: FinanceProfileData;
  onClose: () => void;
}

const TX_TYPE_OPTIONS: Array<{ value: TransactionType; label: string }> = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "transfer", label: "Transfer" },
];

function TransactionFormFields({
  editingTransaction,
  quickAddPreset,
  data,
  onClose,
}: Omit<TransactionModalProps, "open">) {
  const {
    accounts,
    categories,
    transactions,
    templates,
    labels,
    people,
    places,
    goals,
    loans,
    preferences,
  } = data;
  const defaultAccountId =
    accounts.find((a) => a.id === preferences.defaultAccountId)?.id ??
    accounts[0]?.id ??
    "";
  const secondAccountId =
    accounts.find((a) => a.id !== defaultAccountId)?.id ?? defaultAccountId;

  const initialType: TransactionType =
    editingTransaction?.type ?? quickAddPreset?.type ?? "expense";

  const getFirstCatForType = (t: TransactionType) =>
    categories.find((c) => c.kind === (t === "income" ? "income" : "expense"))
      ?.id ??
    categories[0]?.id ??
    "other";

  const [type, setType] = useState<TransactionType>(initialType);
  const [title, setTitle] = useState(
    editingTransaction?.title ?? quickAddPreset?.name ?? ""
  );
  const [amountInput, setAmountInput] = useState(
    editingTransaction
      ? String(editingTransaction.amount)
      : quickAddPreset?.amount
        ? String(quickAddPreset.amount)
        : ""
  );
  const [date, setDate] = useState(
    editingTransaction?.date ?? getTodayIsoDate()
  );
  const [accountId, setAccountId] = useState(
    editingTransaction?.accountId ?? defaultAccountId
  );
  const [toAccountId, setToAccountId] = useState(
    editingTransaction?.toAccountId ?? secondAccountId
  );
  const [categoryId, setCategoryId] = useState(
    editingTransaction?.categoryId ??
      quickAddPreset?.categoryId ??
      getFirstCatForType(initialType)
  );
  const [subCategoryId, setSubCategoryId] = useState(
    editingTransaction?.subCategoryId ?? ""
  );
  const [notes, setNotes] = useState(
    editingTransaction?.notes ?? quickAddPreset?.notes ?? ""
  );
  const [labelIds, setLabelIds] = useState<string[]>(
    editingTransaction?.labelIds ?? []
  );
  const [personId, setPersonId] = useState(editingTransaction?.personId ?? "");
  const [placeId, setPlaceId] = useState(editingTransaction?.placeId ?? "");
  const [goalId, setGoalId] = useState(editingTransaction?.goalId ?? "");
  const [loanId, setLoanId] = useState(editingTransaction?.loanId ?? "");
  const [addToGoalProgress, setAddToGoalProgress] = useState(true);
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | undefined>(
    editingTransaction?.receiptImageDataUrl
  );
  const [receiptFileName, setReceiptFileName] = useState<string | undefined>(
    editingTransaction?.receiptFileName
  );
  const [saveAndAddAnother, setSaveAndAddAnother] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [templateSaved, setTemplateSaved] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [errors, setErrors] = useState<{
    title?: string;
    amount?: string;
    account?: string;
  }>({});

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleCategories = useMemo(() => {
    const targetKind = type === "income" ? "income" : "expense";
    return categories.filter((c) => c.kind === targetKind);
  }, [categories, type]);

  const activeCategory = useMemo(
    () => visibleCategories.find((c) => c.id === categoryId) ?? visibleCategories[0],
    [visibleCategories, categoryId]
  );

  const evaluatedAmount = useMemo(
    () => evaluateMathExpression(amountInput),
    [amountInput]
  );

  const suggestions = useMemo(
    () => getSmartTitleSuggestions(transactions, title, 5),
    [transactions, title]
  );

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const firstCat = getFirstCatForType(nextType);
    setCategoryId(firstCat);
    setSubCategoryId("");
  };

  const applyTemplate = (tpl: TransactionTemplate) => {
    setType(tpl.type);
    setTitle(tpl.title);
    setAmountInput(String(tpl.amount));
    if (accounts.some((a) => a.id === tpl.accountId)) {
      setAccountId(tpl.accountId);
    }
    if (tpl.toAccountId && accounts.some((a) => a.id === tpl.toAccountId)) {
      setToAccountId(tpl.toAccountId);
    }
    setCategoryId(tpl.categoryId);
    setNotes(tpl.notes ?? "");
    setErrors({});
  };

  const handleSaveAsTemplate = () => {
    if (!title.trim() || !evaluatedAmount.valid || evaluatedAmount.value <= 0) {
      setErrors({
        title: !title.trim() ? "Enter a title before saving a template." : undefined,
        amount:
          !evaluatedAmount.valid || evaluatedAmount.value <= 0
            ? "Enter a valid positive amount."
            : undefined,
      });
      return;
    }

    addTemplate({
      name: title.trim(),
      type,
      title: title.trim(),
      amount: evaluatedAmount.value,
      accountId,
      toAccountId: type === "transfer" ? toAccountId : undefined,
      categoryId: activeCategory?.id ?? categoryId,
      notes: notes.trim() || undefined,
    });
    setTemplateSaved(true);
    window.setTimeout(() => setTemplateSaved(false), 1800);
  };

  const handleReceiptChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setSavedBanner("Receipt image must be under 3 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setReceiptDataUrl(reader.result);
        setReceiptFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: { title?: string; amount?: string; account?: string } = {};

    if (!title.trim()) {
      nextErrors.title = "Enter a transaction title.";
    }
    if (!evaluatedAmount.valid || evaluatedAmount.value <= 0) {
      nextErrors.amount = "Enter a valid amount or math expression (e.g. 120+45*2).";
    }
    if (type === "transfer" && accountId === toAccountId && accounts.length > 1) {
      nextErrors.account = "Source and destination accounts must be different.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (!evaluatedAmount.valid) return;

    const payload: TransactionInput = {
      type,
      title: title.trim(),
      amount: evaluatedAmount.value,
      date,
      accountId,
      toAccountId: type === "transfer" ? toAccountId : undefined,
      categoryId:
        type === "transfer" ? "other" : (activeCategory?.id ?? categoryId),
      subCategoryId:
        type === "transfer" ? undefined : subCategoryId || undefined,
      labelIds,
      personId: personId || undefined,
      placeId: placeId || undefined,
      goalId: goalId || undefined,
      loanId: loanId || undefined,
      notes: notes.trim() || undefined,
      receiptImageDataUrl: receiptDataUrl,
      receiptFileName,
    };

    if (editingTransaction) {
      updateTransaction(editingTransaction.id, payload);
      onClose();
      return;
    }

    addTransaction(payload);
    if (goalId && addToGoalProgress) {
      logGoalContribution(goalId, evaluatedAmount.value);
    }

    if (saveAndAddAnother) {
      setSavedBanner(
        `Saved "${payload.title}" (${formatCurrency(payload.amount, preferences.currency)}). Ready for next entry.`
      );
      setTitle("");
      setAmountInput("");
      setNotes("");
      setReceiptDataUrl(undefined);
      setReceiptFileName(undefined);
      setErrors({});
      titleInputRef.current?.focus();
    } else {
      onClose();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      {/* Transaction Type Switcher */}
      <div className="grid grid-cols-3 gap-[var(--spacing-xs)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xs)]">
        {TX_TYPE_OPTIONS.map((opt) => {
          const active = type === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleTypeChange(opt.value)}
              className={cn(
                "rounded-[var(--radius-sm)] py-[var(--spacing-md)] type-text-sm-semibold transition-colors cursor-pointer",
                active
                  ? "bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Templates Quick-Apply */}
      {!editingTransaction && templates.length > 0 && (
        <div className="flex flex-wrap items-center gap-[var(--spacing-xs)]">
          <span className="inline-flex items-center gap-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-tertiary)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Templates:
          </span>
          {templates.slice(0, 6).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="rounded-[var(--radius-full)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-xs-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-brand)] hover:bg-[var(--bg-brand-primary)] hover:text-[var(--text-brand-secondary)] cursor-pointer"
            >
              {tpl.name} · {formatCurrency(tpl.amount, preferences.currency)}
            </button>
          ))}
        </div>
      )}

      {savedBanner && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[var(--utility-success-200)] bg-[var(--bg-success-primary)] px-[var(--spacing-lg)] py-[var(--spacing-md)] type-text-sm-medium text-[var(--text-success-primary)]"
        >
          {savedBanner}
        </div>
      )}

      {/* Title with Smart Autofill */}
      <div className="relative">
        <Input
          ref={titleInputRef}
          label={type === "transfer" ? "Transfer Description" : "Title / Merchant"}
          placeholder={
            type === "transfer"
              ? "e.g., Savings Top-up, ATM Withdrawal"
              : "e.g., Coffee, Freelance Invoice, Groceries"
          }
          value={title}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => window.setTimeout(() => setShowSuggestions(false), 150)}
          onChange={(e) => {
            setTitle(e.target.value);
            setShowSuggestions(true);
            if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
          }}
          destructive={Boolean(errors.title)}
          hint={errors.title}
          autoFocus
        />

        {showSuggestions && !editingTransaction && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-full z-20 mt-[var(--spacing-xs)] flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] shadow-[var(--shadow-lg)]">
            <span className="border-b border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-tertiary)]">
              Recent history suggestions
            </span>
            {suggestions.map((item) => (
              <button
                key={item.title}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setTitle(item.title);
                  if (!amountInput) setAmountInput(String(item.amount));
                  if (accounts.some((a) => a.id === item.accountId)) {
                    setAccountId(item.accountId);
                  }
                  if (item.type !== "transfer") {
                    setType(item.type);
                    setCategoryId(item.categoryId);
                  }
                  setShowSuggestions(false);
                }}
                className="flex items-center justify-between px-[var(--spacing-lg)] py-[var(--spacing-md)] text-left type-text-sm-medium text-[var(--text-primary)] hover:bg-[var(--bg-primary_hover)] cursor-pointer"
              >
                <span>{item.title}</span>
                <span className="type-text-xs-regular tabular-nums text-[var(--text-tertiary)]">
                  {formatCurrency(item.amount, preferences.currency)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Inline Calculator Amount & Date */}
      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Input
          label={`Amount (${preferences.currency}) — Math supported`}
          placeholder="e.g., 120+45*2"
          value={amountInput}
          onChange={(e) => {
            setAmountInput(e.target.value);
            if (errors.amount) setErrors((p) => ({ ...p, amount: undefined }));
          }}
          onBlur={() => {
            if (evaluatedAmount.valid && evaluatedAmount.isExpression) {
              setAmountInput(String(evaluatedAmount.value));
            }
          }}
          iconLeading={<Calculator className="h-4 w-4" aria-hidden="true" />}
          destructive={Boolean(errors.amount)}
          hint={
            errors.amount ??
            (evaluatedAmount.valid && evaluatedAmount.isExpression
              ? `= ${formatCurrency(evaluatedAmount.value, preferences.currency)}`
              : "Type a number or expression like 120+45*2")
          }
        />

        <Input
          label="Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      {/* Account(s) & Category */}
      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Select
          label={type === "transfer" ? "From Account" : "Account"}
          value={accountId}
          onChange={(e) => {
            setAccountId(e.target.value);
            if (errors.account) setErrors((p) => ({ ...p, account: undefined }));
          }}
          destructive={Boolean(errors.account)}
          hint={errors.account}
        >
          {accounts.map((acc) => (
            <option key={acc.id} value={acc.id}>
              {acc.name}
            </option>
          ))}
        </Select>

        {type === "transfer" ? (
          <Select
            label="To Account"
            value={toAccountId}
            onChange={(e) => {
              setToAccountId(e.target.value);
              if (errors.account) setErrors((p) => ({ ...p, account: undefined }));
            }}
            destructive={Boolean(errors.account)}
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </Select>
        ) : (
          <Select
            label="Category"
            value={activeCategory?.id ?? categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setSubCategoryId("");
            }}
          >
            {visibleCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </Select>
        )}
      </div>

      {/* Sub-Category (if available) */}
      {type !== "transfer" &&
        activeCategory &&
        activeCategory.subCategories.length > 0 && (
          <Select
            label="Sub-category (optional)"
            value={subCategoryId}
            onChange={(e) => setSubCategoryId(e.target.value)}
          >
            <option value="">None</option>
            {activeCategory.subCategories.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </Select>
        )}

      {/* Notes & Organizer Links */}
      <Input
        label="Notes (optional)"
        placeholder="Add memo, invoice #, or context..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      {/* Labels, Person, Place, Goal, Loan Links */}
      {(labels.length > 0 ||
        people.length > 0 ||
        places.length > 0 ||
        goals.length > 0 ||
        loans.length > 0) && (
        <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
          <span className="type-text-xs-semibold uppercase tracking-wider text-[var(--text-quarterary)]">
            Organizers &amp; Links (optional)
          </span>

          {labels.length > 0 && (
            <div className="flex flex-wrap items-center gap-[var(--spacing-xs)]">
              {labels.map((lbl) => {
                const selected = labelIds.includes(lbl.id);
                return (
                  <button
                    key={lbl.id}
                    type="button"
                    onClick={() =>
                      setLabelIds((prev) =>
                        selected
                          ? prev.filter((id) => id !== lbl.id)
                          : [...prev, lbl.id]
                      )
                    }
                    className={cn(
                      "rounded-[var(--radius-full)] border px-[var(--spacing-xxs)] py-[1px] transition-all cursor-pointer",
                      selected
                        ? "border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary)]"
                        : "border-transparent opacity-70 hover:opacity-100"
                    )}
                  >
                    <Badge size="sm" color={lbl.color} dot>
                      #{lbl.name}
                    </Badge>
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-2">
            {people.length > 0 && (
              <Select
                label="Person"
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
              >
                <option value="">None</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}

            {places.length > 0 && (
              <Select
                label="Place"
                value={placeId}
                onChange={(e) => setPlaceId(e.target.value)}
              >
                <option value="">None</option>
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}

            {goals.length > 0 && (
              <Select
                label="Savings Goal"
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
              >
                <option value="">None</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            )}

            {loans.length > 0 && (
              <Select
                label="Loan"
                value={loanId}
                onChange={(e) => setLoanId(e.target.value)}
              >
                <option value="">None</option>
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({l.counterparty})
                  </option>
                ))}
              </Select>
            )}
          </div>

          {!editingTransaction && goalId && (
            <label className="inline-flex items-center gap-[var(--spacing-md)] type-text-xs-medium text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={addToGoalProgress}
                onChange={(e) => setAddToGoalProgress(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--bg-brand-solid)]"
              />
              Add this amount to the selected savings goal&apos;s saved progress
            </label>
          )}
        </div>
      )}

      <div className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
          <div className="flex items-center gap-[var(--spacing-md)]">
            <ImagePlus className="h-4 w-4 text-[var(--fg-secondary)]" aria-hidden="true" />
            <span className="type-text-sm-medium text-[var(--text-secondary)]">
              Receipt Attachment (stored offline)
            </span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleReceiptChange}
            className="hidden"
          />
          <div className="flex items-center gap-[var(--spacing-xs)]">
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={() => fileInputRef.current?.click()}
            >
              {receiptDataUrl ? "Replace Image" : "Attach Image"}
            </Button>
            {receiptDataUrl && (
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                destructive
                onClick={() => {
                  setReceiptDataUrl(undefined);
                  setReceiptFileName(undefined);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>

        {receiptDataUrl && (
          <div className="flex items-center gap-[var(--spacing-lg)] pt-[var(--spacing-xs)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={receiptDataUrl}
              alt={receiptFileName ?? "Receipt attachment"}
              className="h-16 w-16 rounded-[var(--radius-sm)] border border-[var(--border-primary)] object-cover"
            />
            <div className="flex flex-col">
              <span className="type-text-xs-medium text-[var(--text-primary)]">
                {receiptFileName ?? "Receipt attached"}
              </span>
              <Badge size="sm" color="success">
                Stored locally in IndexedDB
              </Badge>
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-2xl)]">
        <div className="flex flex-wrap items-center gap-[var(--spacing-lg)]">
          {!editingTransaction && (
            <label className="inline-flex items-center gap-[var(--spacing-md)] type-text-sm-medium text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={saveAndAddAnother}
                onChange={(e) => setSaveAndAddAnother(e.target.checked)}
                className="h-4 w-4 rounded-[var(--radius-xs)] accent-[var(--bg-brand-solid)]"
              />
              <Repeat className="h-3.5 w-3.5 text-[var(--fg-quarterary)]" aria-hidden="true" />
              Save &amp; Add Another
            </label>
          )}
          {!editingTransaction && (
            <Button
              size="sm"
              hierarchy="tertiary-color"
              onClick={handleSaveAsTemplate}
              iconLeading={
                templateSaved ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
            >
              {templateSaved ? "Template Saved" : "Save as Template"}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-[var(--spacing-lg)]">
          <Button hierarchy="secondary-gray" onClick={onClose}>
            {saveAndAddAnother ? "Done" : "Cancel"}
          </Button>
          <Button type="submit" hierarchy="primary">
            {editingTransaction ? "Save Changes" : "Save Transaction"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function TransactionModal({
  open,
  editingTransaction,
  quickAddPreset,
  data,
  onClose,
}: TransactionModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTransaction ? "Edit Transaction" : "Add Transaction"}
      description="Supports expenses, income, transfers, inline math, templates, and local receipts."
      icon={<Receipt className="h-5 w-5" aria-hidden="true" />}
      maxWidthClass="max-w-[var(--width-md)]"
    >
      {open && (
        <TransactionFormFields
          key={`${editingTransaction?.id ?? "new"}-${quickAddPreset?.name ?? ""}-${quickAddPreset?.amount ?? ""}`}
          editingTransaction={editingTransaction}
          quickAddPreset={quickAddPreset}
          data={data}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
