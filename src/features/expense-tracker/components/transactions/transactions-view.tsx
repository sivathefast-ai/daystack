"use client";

import {
  ArrowLeftRight,
  Image as ImageIcon,
  Pencil,
  Plus,
  Receipt,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, EmptyState, Input, Modal, Select } from "@/components/ui";
import { formatLocalDate } from "@/lib/format";
import {
  deleteTemplate,
  deleteTransaction,
  loadSampleProfileData,
} from "../../storage/store";
import type {
  FinanceProfileData,
  Transaction,
  TransactionType,
} from "../../types/finance";
import {
  formatMoney,
  groupTransactionsByDate,
  resolveCategory,
} from "../../utils/finance";
import { FinanceIcon } from "../icons";

interface TransactionsViewProps {
  data: FinanceProfileData;
  onAdd: () => void;
  onEdit: (tx: Transaction) => void;
}

export function TransactionsView({
  data,
  onAdd,
  onEdit,
}: TransactionsViewProps) {
  const { currency, privacyMode } = data.preferences;
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TransactionType | "all">("all");
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [previewReceipt, setPreviewReceipt] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  const accountMap = useMemo(
    () => Object.fromEntries(data.accounts.map((a) => [a.id, a])),
    [data.accounts]
  );
  const labelMap = useMemo(
    () => Object.fromEntries(data.labels.map((l) => [l.id, l])),
    [data.labels]
  );
  const personMap = useMemo(
    () => Object.fromEntries(data.people.map((p) => [p.id, p])),
    [data.people]
  );
  const placeMap = useMemo(
    () => Object.fromEntries(data.places.map((p) => [p.id, p])),
    [data.places]
  );
  const goalMap = useMemo(
    () => Object.fromEntries(data.goals.map((g) => [g.id, g])),
    [data.goals]
  );
  const loanMap = useMemo(
    () => Object.fromEntries(data.loans.map((l) => [l.id, l])),
    [data.loans]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.transactions.filter((tx) => {
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (
        accountFilter !== "all" &&
        tx.accountId !== accountFilter &&
        tx.toAccountId !== accountFilter
      ) {
        return false;
      }
      if (categoryFilter !== "all" && tx.categoryId !== categoryFilter) {
        return false;
      }
      if (q) {
        const catLabel = resolveCategory(data.categories, tx.categoryId).label.toLowerCase();
        const matchesTitle = tx.title.toLowerCase().includes(q);
        const matchesNotes = tx.notes?.toLowerCase().includes(q) ?? false;
        if (!matchesTitle && !matchesNotes && !catLabel.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [
    data.transactions,
    data.categories,
    search,
    typeFilter,
    accountFilter,
    categoryFilter,
  ]);

  const grouped = useMemo(() => groupTransactionsByDate(filtered), [filtered]);

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      {/* Saved Templates Bar */}
      {data.templates.length > 0 && (
        <div className="flex flex-wrap items-center gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] px-[var(--spacing-2xl)] py-[var(--spacing-lg)] shadow-[var(--shadow-xs)]">
          <span className="inline-flex items-center gap-[var(--spacing-xs)] type-text-xs-semibold uppercase tracking-wider text-[var(--text-quarterary)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Saved Templates
          </span>
          {data.templates.map((tpl) => (
            <div
              key={tpl.id}
              className="inline-flex items-center gap-[var(--spacing-xs)] rounded-[var(--radius-full)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-xs)]"
            >
              <span className="type-text-xs-medium text-[var(--text-primary)]">
                {tpl.name}
              </span>
              <span className="type-text-xs-regular tabular-nums text-[var(--text-tertiary)]">
                {formatMoney(tpl.amount, currency, privacyMode)}
              </span>
              <button
                type="button"
                onClick={() => deleteTemplate(tpl.id)}
                aria-label={`Delete template ${tpl.name}`}
                className="ml-[var(--spacing-xxs)] text-[var(--fg-quinary)] hover:text-[var(--fg-error-primary)] cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]">
        <div className="grid gap-[var(--spacing-lg)] md:grid-cols-12">
          <div className="md:col-span-4">
            <Input
              aria-label="Search transactions"
              placeholder="Search title, notes, or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              iconLeading={<Search className="h-4 w-4" aria-hidden="true" />}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as TransactionType | "all")
              }
            >
              <option value="all">All types</option>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
              <option value="transfer">Transfer</option>
            </Select>
          </div>
          <div className="md:col-span-3">
            <Select
              aria-label="Filter by account"
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
            >
              <option value="all">All accounts</option>
              {data.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-3">
            <Select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All categories</option>
              {data.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {/* Empty State or Date-Grouped Ledger */}
      {data.transactions.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" aria-hidden="true" />}
          title="No transactions logged yet"
          description="Log your first expense, income, or transfer, or load sample data to explore accounts and net worth."
          actions={
            <>
              <Button
                size="lg"
                hierarchy="secondary-gray"
                onClick={loadSampleProfileData}
                iconLeading={<Sparkles className="h-4 w-4" aria-hidden="true" />}
              >
                Load Sample Data
              </Button>
              <Button
                size="lg"
                hierarchy="primary"
                onClick={onAdd}
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Add Transaction
              </Button>
            </>
          }
        />
      ) : grouped.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" aria-hidden="true" />}
          title="No matching transactions"
          description="Try clearing your search or filter selections."
          actions={
            <Button
              size="md"
              hierarchy="secondary-gray"
              onClick={() => {
                setSearch("");
                setTypeFilter("all");
                setAccountFilter("all");
                setCategoryFilter("all");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          {grouped.map((group) => (
            <div
              key={group.date}
              className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] shadow-[var(--shadow-xs)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-2xl)] py-[var(--spacing-md)]">
                <span className="type-text-sm-semibold text-[var(--text-secondary)]">
                  {formatLocalDate(group.date)}
                </span>
                <span className="type-text-xs-medium tabular-nums text-[var(--text-tertiary)]">
                  Net: {group.netTotal >= 0 ? "+" : ""}
                  {formatMoney(group.netTotal, currency, privacyMode)}
                </span>
              </div>

              <div className="divide-y divide-[var(--border-secondary)]">
                {group.items.map((tx) => {
                  const category = resolveCategory(data.categories, tx.categoryId);
                  const fromAcc = accountMap[tx.accountId];
                  const toAcc = tx.toAccountId ? accountMap[tx.toAccountId] : undefined;
                  const subCatName =
                    tx.subCategoryId &&
                    category.subCategories.find((s) => s.id === tx.subCategoryId)
                      ?.name;
                  const linkedPerson = tx.personId ? personMap[tx.personId] : undefined;
                  const linkedPlace = tx.placeId ? placeMap[tx.placeId] : undefined;
                  const linkedGoal = tx.goalId ? goalMap[tx.goalId] : undefined;
                  const linkedLoan = tx.loanId ? loanMap[tx.loanId] : undefined;
                  const linkedLabels = (tx.labelIds ?? [])
                    .map((id) => labelMap[id])
                    .filter(Boolean);

                  return (
                    <div
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)] px-[var(--spacing-2xl)] py-[var(--spacing-xl)] transition-colors hover:bg-[var(--bg-primary_hover)]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-[var(--spacing-lg)]">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)]">
                          {tx.type === "transfer" ? (
                            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <FinanceIcon name={category.icon} className="h-4 w-4" />
                          )}
                        </div>
                        <div className="flex min-w-0 flex-col gap-[var(--spacing-xxs)]">
                          <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                            <span className="truncate type-text-sm-semibold text-[var(--text-primary)]">
                              {tx.title}
                            </span>
                            {tx.type === "transfer" ? (
                              <Badge size="sm" color="blue-light">
                                Transfer
                              </Badge>
                            ) : (
                              <Badge
                                size="sm"
                                color={category.badgeColor}
                                iconLeading={
                                  <FinanceIcon
                                    name={category.icon}
                                    className="h-3 w-3"
                                  />
                                }
                              >
                                {category.label}
                                {subCatName ? ` · ${subCatName}` : ""}
                              </Badge>
                            )}
                            {linkedLabels.map((lbl) => (
                              <Badge key={lbl.id} size="sm" color={lbl.color} dot>
                                #{lbl.name}
                              </Badge>
                            ))}
                            {linkedPerson && (
                              <Badge size="sm" color="gray">
                                @{linkedPerson.name}
                              </Badge>
                            )}
                            {linkedPlace && (
                              <Badge size="sm" color="gray">
                                {linkedPlace.name}
                              </Badge>
                            )}
                            {linkedGoal && (
                              <Badge size="sm" color={linkedGoal.color}>
                                Goal: {linkedGoal.name}
                              </Badge>
                            )}
                            {linkedLoan && (
                              <Badge size="sm" color="indigo">
                                Loan: {linkedLoan.title}
                              </Badge>
                            )}
                            {tx.receiptImageDataUrl && (
                              <button
                                type="button"
                                onClick={() => setPreviewReceipt(tx)}
                                className="inline-flex items-center gap-[var(--spacing-xxs)] rounded-[var(--radius-full)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[1px] type-text-xs-medium text-[var(--text-brand-secondary)] hover:bg-[var(--bg-brand-primary)] cursor-pointer"
                              >
                                <ImageIcon className="h-3 w-3" aria-hidden="true" />
                                Receipt
                              </button>
                            )}
                          </div>
                          <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                            {tx.type === "transfer"
                              ? `${fromAcc?.name ?? "Account"} → ${toAcc?.name ?? "Account"}`
                              : fromAcc?.name ?? "Account"}
                            {tx.notes ? ` · ${tx.notes}` : ""}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-[var(--spacing-xl)]">
                        <span
                          className={
                            tx.type === "income"
                              ? "type-text-md-semibold tabular-nums text-[var(--text-success-primary)]"
                              : tx.type === "transfer"
                                ? "type-text-md-semibold tabular-nums text-[var(--text-secondary)]"
                                : "type-text-md-semibold tabular-nums text-[var(--text-primary)]"
                          }
                        >
                          {tx.type === "income"
                            ? "+"
                            : tx.type === "expense"
                              ? "-"
                              : ""}
                          {formatMoney(tx.amount, currency, privacyMode)}
                        </span>

                        <div className="flex items-center gap-[var(--spacing-md)]">
                          <Button
                            size="sm"
                            hierarchy="tertiary-gray"
                            onClick={() => onEdit(tx)}
                            aria-label={`Edit ${tx.title}`}
                            className="px-[var(--spacing-md)]"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            size="sm"
                            hierarchy="tertiary-gray"
                            destructive
                            onClick={() => setDeletingTx(tx)}
                            aria-label={`Delete ${tx.title}`}
                            className="px-[var(--spacing-md)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Receipt Lightbox Modal */}
      <Modal
        open={Boolean(previewReceipt)}
        onClose={() => setPreviewReceipt(null)}
        title={previewReceipt?.title ?? "Receipt Preview"}
        description={previewReceipt?.receiptFileName ?? "Attached receipt image"}
        icon={<ImageIcon className="h-5 w-5" aria-hidden="true" />}
        maxWidthClass="max-w-[var(--width-md)]"
      >
        {previewReceipt?.receiptImageDataUrl && (
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewReceipt.receiptImageDataUrl}
              alt={previewReceipt.receiptFileName ?? "Receipt"}
              className="max-h-[65vh] rounded-[var(--radius-md)] border border-[var(--border-secondary)] object-contain"
            />
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <Modal
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        title="Delete transaction?"
        description={
          deletingTx
            ? `Remove "${deletingTx.title}"? Account balances will recalculate automatically.`
            : undefined
        }
        icon={<Trash2 className="h-5 w-5 text-[var(--fg-error-primary)]" aria-hidden="true" />}
        maxWidthClass="max-w-[var(--width-xs)]"
        footer={
          <>
            <Button hierarchy="secondary-gray" onClick={() => setDeletingTx(null)}>
              Cancel
            </Button>
            <Button
              hierarchy="primary"
              destructive
              onClick={() => {
                if (deletingTx) deleteTransaction(deletingTx.id);
                setDeletingTx(null);
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="type-text-sm-regular text-[var(--text-tertiary)]">
          This action removes the transaction from your offline store.
        </p>
      </Modal>
    </div>
  );
}
