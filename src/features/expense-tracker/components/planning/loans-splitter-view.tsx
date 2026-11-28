"use client";

import {
  ArrowRight,
  CheckCircle2,
  Handshake,
  Pencil,
  Plus,
  Receipt,
  Scale,
  Trash2,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  MetricCard,
  Modal,
  Select,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatLocalDate, getTodayIsoDate } from "@/lib/format";
import {
  addLoanItem,
  addSplitBillItem,
  deleteLoanItem,
  deleteSplitBillItem,
  logLoanRepayment,
  markSplitBillAllSettled,
  toggleLoanSettled,
  toggleSplitShareSettled,
  updateLoanItem,
  useTodayIsoDate,
} from "../../storage/store";
import type {
  Account,
  FinanceProfileData,
  LoanDirection,
  LoanItem,
  SplitMode,
} from "../../types/finance";
import { computeLoanTotals, formatMoney } from "../../utils/finance";
import {
  buildSplitParticipants,
  computeSplitSettlements,
  evaluateLoan,
} from "../../utils/phase3";

interface LoansSplitterViewProps {
  data: FinanceProfileData;
}

const DIRECTION_LABEL: Record<LoanDirection, string> = {
  lent: "Money Lent",
  borrowed: "Borrowed",
  "bank-loan": "Bank Loan",
};

function LoanFormFields({
  editingLoan,
  currency,
  onClose,
}: {
  editingLoan: LoanItem | null;
  currency: FinanceProfileData["preferences"]["currency"];
  onClose: () => void;
}) {
  const [title, setTitle] = useState(editingLoan?.title ?? "");
  const [direction, setDirection] = useState<LoanDirection>(
    editingLoan?.direction ?? "lent"
  );
  const [counterparty, setCounterparty] = useState(
    editingLoan?.counterparty ?? ""
  );
  const [principal, setPrincipal] = useState(
    editingLoan ? String(editingLoan.principal) : ""
  );
  const [dueDate, setDueDate] = useState(editingLoan?.dueDate ?? "");
  const [notes, setNotes] = useState(editingLoan?.notes ?? "");
  const [errors, setErrors] = useState<{
    title?: string;
    counterparty?: string;
    principal?: string;
  }>({});

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(principal);
    const nextErrors: {
      title?: string;
      counterparty?: string;
      principal?: string;
    } = {};

    if (!title.trim()) nextErrors.title = "Enter a loan title.";
    if (!counterparty.trim()) {
      nextErrors.counterparty = "Enter the person or bank name.";
    }
    if (!principal.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      nextErrors.principal = "Enter a valid principal amount greater than 0.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      title: title.trim(),
      direction,
      counterparty: counterparty.trim(),
      principal: parsed,
      dueDate: dueDate || undefined,
      notes: notes.trim() || undefined,
    };

    if (editingLoan) {
      updateLoanItem(editingLoan.id, payload);
    } else {
      addLoanItem(payload);
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      <Input
        label="Loan Title"
        placeholder="e.g., Dinner Loan, Car EMI, Security Deposit"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
        }}
        destructive={Boolean(errors.title)}
        hint={errors.title}
        autoFocus
      />

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Select
          label="Loan Type"
          value={direction}
          onChange={(e) => setDirection(e.target.value as LoanDirection)}
        >
          <option value="lent">Money Lent (Owed to you)</option>
          <option value="borrowed">Borrowed (You owe)</option>
          <option value="bank-loan">Bank Loan (You owe)</option>
        </Select>

        <Input
          label="Person / Lender / Bank"
          placeholder="e.g., Alex Rivera, Chase Bank"
          value={counterparty}
          onChange={(e) => {
            setCounterparty(e.target.value);
            if (errors.counterparty)
              setErrors((p) => ({ ...p, counterparty: undefined }));
          }}
          destructive={Boolean(errors.counterparty)}
          hint={errors.counterparty}
        />
      </div>

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Input
          label={`Principal Amount (${currency})`}
          type="number"
          step="0.01"
          min="0.01"
          placeholder="0.00"
          value={principal}
          onChange={(e) => {
            setPrincipal(e.target.value);
            if (errors.principal)
              setErrors((p) => ({ ...p, principal: undefined }));
          }}
          destructive={Boolean(errors.principal)}
          hint={errors.principal}
        />

        <Input
          label="Due Date (optional)"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
      </div>

      <Input
        label="Notes (optional)"
        placeholder="Interest terms, reference..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          {editingLoan ? "Save Loan" : "Add Loan"}
        </Button>
      </div>
    </form>
  );
}

function RepaymentFormFields({
  loan,
  accounts,
  currency,
  onClose,
}: {
  loan: LoanItem;
  accounts: Account[];
  currency: FinanceProfileData["preferences"]["currency"];
  onClose: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(getTodayIsoDate());
  const [note, setNote] = useState("");
  const [recordTx, setRecordTx] = useState(false);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [error, setError] = useState<string | undefined>();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(amount);
    if (!amount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setError("Enter a valid repayment amount greater than 0.");
      return;
    }

    logLoanRepayment(loan.id, {
      amount: parsed,
      date,
      note,
      recordAccountTransaction: recordTx,
      accountId,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Input
          label={`Repayment Amount (${currency})`}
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
        <Input
          label="Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      <label className="flex items-start gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)] cursor-pointer">
        <input
          type="checkbox"
          checked={recordTx}
          onChange={(e) => setRecordTx(e.target.checked)}
          className="mt-1 h-4 w-4 accent-[var(--bg-brand-solid)]"
        />
        <div>
          <p className="type-text-sm-semibold text-[var(--text-primary)]">
            Also record as account transaction
          </p>
          <p className="type-text-xs-regular text-[var(--text-tertiary)]">
            {loan.direction === "lent"
              ? "Adds an Income entry to the selected account."
              : "Adds an Expense entry to the selected account."}
          </p>
        </div>
      </label>

      {recordTx && (
        <Select
          label="Account"
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
        >
          {accounts.map((acc) => (
            <option key={acc.id} value={acc.id}>
              {acc.name}
            </option>
          ))}
        </Select>
      )}

      <Input
        label="Note (optional)"
        placeholder="Installment #2..."
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          Save Repayment
        </Button>
      </div>
    </form>
  );
}

interface ParticipantDraft {
  id: string;
  name: string;
  shareAmount: string;
  sharePercent: string;
  settled: boolean;
}

function SplitBillFormFields({
  currency,
  onClose,
}: {
  currency: FinanceProfileData["preferences"]["currency"];
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [paidBy, setPaidBy] = useState("You");
  const [mode, setMode] = useState<SplitMode>("equal");
  const [date, setDate] = useState(getTodayIsoDate());
  const [drafts, setDrafts] = useState<ParticipantDraft[]>([
    { id: "p-1", name: "You", shareAmount: "0", sharePercent: "50", settled: true },
    { id: "p-2", name: "", shareAmount: "0", sharePercent: "50", settled: false },
  ]);
  const [error, setError] = useState<string | undefined>();

  const parsedTotal = Number(totalAmount) || 0;

  const computedParticipants = useMemo(
    () =>
      buildSplitParticipants(
        parsedTotal,
        mode,
        drafts.map((d) => ({
          id: d.id,
          name: d.name,
          shareAmount: Number(d.shareAmount) || 0,
          sharePercent: Number(d.sharePercent) || 0,
          settled: d.name.trim().toLowerCase() === paidBy.trim().toLowerCase()
            ? true
            : d.settled,
        }))
      ),
    [parsedTotal, mode, drafts, paidBy]
  );

  const handleAddParticipant = () => {
    setDrafts((prev) => [
      ...prev,
      {
        id: `p-${Date.now()}-${prev.length}`,
        name: "",
        shareAmount: "0",
        sharePercent: "0",
        settled: false,
      },
    ]);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError("Enter a bill description.");
      return;
    }
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      setError("Enter a valid total amount greater than 0.");
      return;
    }
    const validParticipants = computedParticipants.filter((p) => p.name.length > 0);
    if (validParticipants.length < 2) {
      setError("Add at least two participants with names.");
      return;
    }

    if (mode === "percentage") {
      const pctSum = validParticipants.reduce(
        (sum, p) => sum + (p.sharePercent ?? 0),
        0
      );
      if (Math.abs(pctSum - 100) > 0.5) {
        setError(`Percentages must sum to 100% (currently ${pctSum}%).`);
        return;
      }
    }

    if (mode === "custom") {
      const amtSum = validParticipants.reduce((sum, p) => sum + p.shareAmount, 0);
      if (Math.abs(amtSum - parsedTotal) > 0.05) {
        setError(
          `Custom shares (${amtSum.toFixed(2)}) must equal total (${parsedTotal.toFixed(2)}).`
        );
        return;
      }
    }

    addSplitBillItem({
      title: title.trim(),
      totalAmount: parsedTotal,
      paidBy: paidBy.trim() || "You",
      mode,
      date,
      participants: validParticipants,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      {error && (
        <div className="rounded-[var(--radius-md)] border border-[var(--border-error)] bg-[var(--bg-error-primary)] px-[var(--spacing-lg)] py-[var(--spacing-md)] type-text-sm-medium text-[var(--text-error-primary)]">
          {error}
        </div>
      )}

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
        <Input
          label="Bill Description"
          placeholder="e.g., Dinner at Bistro, Road Trip Gas"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError(undefined);
          }}
          autoFocus
        />
        <Input
          label={`Total Amount (${currency})`}
          type="number"
          step="0.01"
          min="0.01"
          placeholder="0.00"
          value={totalAmount}
          onChange={(e) => {
            setTotalAmount(e.target.value);
            if (error) setError(undefined);
          }}
        />
      </div>

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-3">
        <Input
          label="Paid By"
          value={paidBy}
          onChange={(e) => setPaidBy(e.target.value)}
        />
        <Select
          label="Split Mode"
          value={mode}
          onChange={(e) => setMode(e.target.value as SplitMode)}
        >
          <option value="equal">Equal Split</option>
          <option value="percentage">Percentage (%)</option>
          <option value="custom">Custom Amounts</option>
        </Select>
        <Input
          label="Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      {/* Participants */}
      <div className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
        <div className="flex items-center justify-between">
          <span className="type-text-sm-semibold text-[var(--text-primary)]">
            Participants ({drafts.length})
          </span>
          <Button size="sm" hierarchy="secondary-gray" onClick={handleAddParticipant}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Person
          </Button>
        </div>

        <div className="flex flex-col gap-[var(--spacing-md)]">
          {drafts.map((draft, index) => {
            const preview = computedParticipants[index];
            return (
              <div
                key={draft.id}
                className="grid items-center gap-[var(--spacing-md)] sm:grid-cols-12"
              >
                <div className="sm:col-span-6">
                  <Input
                    placeholder={`Participant ${index + 1}`}
                    inputSize="sm"
                    value={draft.name}
                    onChange={(e) =>
                      setDrafts((prev) =>
                        prev.map((d) =>
                          d.id === draft.id ? { ...d, name: e.target.value } : d
                        )
                      )
                    }
                  />
                </div>
                {mode === "percentage" ? (
                  <div className="sm:col-span-4">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      inputSize="sm"
                      placeholder="%"
                      value={draft.sharePercent}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d) =>
                            d.id === draft.id
                              ? { ...d, sharePercent: e.target.value }
                              : d
                          )
                        )
                      }
                    />
                  </div>
                ) : mode === "custom" ? (
                  <div className="sm:col-span-4">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      inputSize="sm"
                      placeholder="Amount"
                      value={draft.shareAmount}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((d) =>
                            d.id === draft.id
                              ? { ...d, shareAmount: e.target.value }
                              : d
                          )
                        )
                      }
                    />
                  </div>
                ) : (
                  <div className="sm:col-span-4">
                    <span className="type-text-sm-semibold tabular-nums text-[var(--text-secondary)]">
                      {formatMoney(preview?.shareAmount ?? 0, currency)}
                    </span>
                  </div>
                )}

                <div className="flex justify-end sm:col-span-2">
                  {drafts.length > 2 && (
                    <Button
                      size="sm"
                      hierarchy="tertiary-gray"
                      destructive
                      onClick={() =>
                        setDrafts((prev) =>
                          prev.filter((d) => d.id !== draft.id)
                        )
                      }
                      className="px-[var(--spacing-xs)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          Save Split Bill
        </Button>
      </div>
    </form>
  );
}

export function LoansSplitterView({ data }: LoansSplitterViewProps) {
  const { currency, privacyMode } = data.preferences;
  const todayIso = useTodayIsoDate();

  const [subMode, setSubMode] = useState<"loans" | "splitter">("loans");
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<LoanItem | null>(null);
  const [repayingLoan, setRepayingLoan] = useState<LoanItem | null>(null);
  const [splitModalOpen, setSplitModalOpen] = useState(false);

  const loanTotals = useMemo(() => computeLoanTotals(data.loans), [data.loans]);

  const splitSummary = useMemo(() => {
    let totalSplit = 0;
    let unsettledTotal = 0;
    let settledBills = 0;
    for (const bill of data.splitBills) {
      totalSplit += bill.totalAmount;
      const calc = computeSplitSettlements(bill);
      unsettledTotal += calc.unsettledTotal;
      if (calc.unsettledTotal === 0) settledBills += 1;
    }
    return { totalSplit, unsettledTotal, settledBills };
  }, [data.splitBills]);

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      {/* Sub-mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
        <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xs)]">
          <button
            type="button"
            onClick={() => setSubMode("loans")}
            className={cn(
              "inline-flex items-center gap-[var(--spacing-xs)] rounded-[var(--radius-sm)] px-[var(--spacing-xl)] py-[var(--spacing-xs)] type-text-sm-semibold cursor-pointer",
              subMode === "loans"
                ? "bg-[var(--bg-brand-primary)] text-[var(--text-brand-secondary)]"
                : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
            )}
          >
            <Handshake className="h-4 w-4" aria-hidden="true" />
            Loans ({data.loans.length})
          </button>
          <button
            type="button"
            onClick={() => setSubMode("splitter")}
            className={cn(
              "inline-flex items-center gap-[var(--spacing-xs)] rounded-[var(--radius-sm)] px-[var(--spacing-xl)] py-[var(--spacing-xs)] type-text-sm-semibold cursor-pointer",
              subMode === "splitter"
                ? "bg-[var(--bg-brand-primary)] text-[var(--text-brand-secondary)]"
                : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
            )}
          >
            <Scale className="h-4 w-4" aria-hidden="true" />
            Bill Splitter ({data.splitBills.length})
          </button>
        </div>

        {subMode === "loans" ? (
          <Button
            size="md"
            hierarchy="primary"
            onClick={() => {
              setEditingLoan(null);
              setLoanModalOpen(true);
            }}
            iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Add Loan
          </Button>
        ) : (
          <Button
            size="md"
            hierarchy="primary"
            onClick={() => setSplitModalOpen(true)}
            iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Split New Bill
          </Button>
        )}
      </div>

      {subMode === "loans" ? (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-3">
            <MetricCard
              label="Lent Outstanding (Owed to you)"
              value={formatMoney(loanTotals.lentOutstanding, currency, privacyMode)}
              supportingText="Included positively in Net Worth"
            />
            <MetricCard
              label="Borrowed & Bank Loans"
              value={formatMoney(loanTotals.borrowedOutstanding, currency, privacyMode)}
              supportingText="Deducted from Net Worth"
            />
            <MetricCard
              label="Active Loans"
              value={String(data.loans.filter((l) => !l.settled).length)}
              supportingText={`${data.loans.length} total tracked`}
            />
          </div>

          {data.loans.length === 0 ? (
            <EmptyState
              icon={<Handshake className="h-6 w-6" aria-hidden="true" />}
              title="No loans recorded yet"
              description="Track money lent to friends, borrowed amounts, or bank loans with partial repayment logs."
              actions={
                <Button
                  size="lg"
                  hierarchy="primary"
                  onClick={() => {
                    setEditingLoan(null);
                    setLoanModalOpen(true);
                  }}
                  iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Add First Loan
                </Button>
              }
            />
          ) : (
            <div className="grid gap-[var(--spacing-2xl)] md:grid-cols-2">
              {data.loans.map((loan) => {
                const ev = evaluateLoan(loan, todayIso);
                return (
                  <div
                    key={loan.id}
                    className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
                  >
                    <div className="flex flex-col gap-[var(--spacing-md)]">
                      <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                        <div>
                          <div className="flex flex-wrap items-center gap-[var(--spacing-xs)]">
                            <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                              {loan.title}
                            </h3>
                            <Badge
                              size="sm"
                              color={
                                loan.direction === "lent"
                                  ? "success"
                                  : loan.direction === "bank-loan"
                                    ? "indigo"
                                    : "warning"
                              }
                            >
                              {DIRECTION_LABEL[loan.direction]}
                            </Badge>
                            {loan.settled && (
                              <Badge size="sm" color="success" dot>
                                Settled
                              </Badge>
                            )}
                            {ev.isOverdue && (
                              <Badge size="sm" color="error" dot>
                                Overdue
                              </Badge>
                            )}
                          </div>
                          <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                            Counterparty: {loan.counterparty}
                            {loan.dueDate ? ` · Due ${formatLocalDate(loan.dueDate)}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-[var(--spacing-xs)]">
                          <Button
                            size="sm"
                            hierarchy="tertiary-gray"
                            onClick={() => {
                              setEditingLoan(loan);
                              setLoanModalOpen(true);
                            }}
                            className="px-[var(--spacing-md)]"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            size="sm"
                            hierarchy="tertiary-gray"
                            destructive
                            onClick={() => deleteLoanItem(loan.id)}
                            className="px-[var(--spacing-md)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                            Outstanding:{" "}
                          </span>
                          <span className="type-text-lg-semibold tabular-nums text-[var(--text-primary)]">
                            {formatMoney(ev.outstanding, currency, privacyMode)}
                          </span>
                        </div>
                        <span className="type-text-xs-regular tabular-nums text-[var(--text-tertiary)]">
                          Principal: {formatMoney(loan.principal, currency, privacyMode)}
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                        <div
                          className={cn(
                            "h-full rounded-[var(--radius-full)] transition-all",
                            loan.settled
                              ? "bg-[var(--bg-success-solid)]"
                              : "bg-[var(--bg-brand-solid)]"
                          )}
                          style={{ width: `${loan.settled ? 100 : ev.percentRepaid}%` }}
                        />
                      </div>

                      {loan.repayments.length > 0 && (
                        <div className="flex flex-col gap-[var(--spacing-xxs)] rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]">
                          <span className="type-text-xs-semibold text-[var(--text-secondary)]">
                            Repayments ({loan.repayments.length})
                          </span>
                          {loan.repayments.slice(-3).map((rep) => (
                            <div
                              key={rep.id}
                              className="flex items-center justify-between type-text-xs-regular text-[var(--text-tertiary)]"
                            >
                              <span>
                                {formatLocalDate(rep.date)}
                                {rep.note ? ` · ${rep.note}` : ""}
                              </span>
                              <span className="tabular-nums text-[var(--text-primary)]">
                                {formatMoney(rep.amount, currency, privacyMode)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
                      {!loan.settled && (
                        <Button
                          size="sm"
                          hierarchy="secondary-color"
                          onClick={() => setRepayingLoan(loan)}
                          iconLeading={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Log Repayment
                        </Button>
                      )}
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        onClick={() => toggleLoanSettled(loan.id)}
                        iconLeading={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        {loan.settled ? "Reopen Loan" : "Mark Settled"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Bill Splitter */
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-3">
            <MetricCard
              label="Total Split Volume"
              value={formatMoney(splitSummary.totalSplit, currency, privacyMode)}
              supportingText={`${data.splitBills.length} shared bill(s)`}
            />
            <MetricCard
              label="Pending Settlements"
              value={formatMoney(splitSummary.unsettledTotal, currency, privacyMode)}
              supportingText="Unsettled participant shares"
            />
            <MetricCard
              label="Fully Settled Bills"
              value={String(splitSummary.settledBills)}
              supportingText={`Of ${data.splitBills.length} bill(s)`}
            />
          </div>

          {data.splitBills.length === 0 ? (
            <EmptyState
              icon={<Receipt className="h-6 w-6" aria-hidden="true" />}
              title="No split bills yet"
              description="Split shared restaurant tabs, trips, or household bills equally, by percentage, or custom amounts."
              actions={
                <Button
                  size="lg"
                  hierarchy="primary"
                  onClick={() => setSplitModalOpen(true)}
                  iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Split First Bill
                </Button>
              }
            />
          ) : (
            <div className="grid gap-[var(--spacing-2xl)] md:grid-cols-2">
              {data.splitBills.map((bill) => {
                const { instructions, unsettledTotal } =
                  computeSplitSettlements(bill);
                const allSettled = unsettledTotal === 0;

                return (
                  <div
                    key={bill.id}
                    className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
                  >
                    <div className="flex flex-col gap-[var(--spacing-lg)]">
                      <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                        <div>
                          <div className="flex flex-wrap items-center gap-[var(--spacing-xs)]">
                            <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                              {bill.title}
                            </h3>
                            <Badge size="sm" color="brand">
                              {bill.mode}
                            </Badge>
                            <Badge
                              size="sm"
                              color={allSettled ? "success" : "warning"}
                              dot
                            >
                              {allSettled ? "Settled" : "Pending"}
                            </Badge>
                          </div>
                          <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                            {formatLocalDate(bill.date)} · Paid by {bill.paidBy} · Total{" "}
                            {formatMoney(bill.totalAmount, currency, privacyMode)}
                          </p>
                        </div>

                        <Button
                          size="sm"
                          hierarchy="tertiary-gray"
                          destructive
                          onClick={() => deleteSplitBillItem(bill.id)}
                          className="px-[var(--spacing-md)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>

                      {/* Participant Shares */}
                      <div className="flex flex-col gap-[var(--spacing-xs)]">
                        {bill.participants.map((p) => (
                          <label
                            key={p.id}
                            className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-xs)] cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-[var(--spacing-md)] type-text-sm-medium text-[var(--text-primary)]">
                              <input
                                type="checkbox"
                                checked={p.settled}
                                onChange={() =>
                                  toggleSplitShareSettled(bill.id, p.id)
                                }
                                className="h-4 w-4 accent-[var(--bg-brand-solid)]"
                              />
                              <span className={p.settled ? "line-through opacity-70" : ""}>
                                {p.name}
                              </span>
                            </span>
                            <span className="type-text-sm-semibold tabular-nums text-[var(--text-primary)]">
                              {formatMoney(p.shareAmount, currency, privacyMode)}
                            </span>
                          </label>
                        ))}
                      </div>

                      {/* Who Owes Whom */}
                      {instructions.length > 0 && (
                        <div className="flex flex-col gap-[var(--spacing-xs)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] p-[var(--spacing-lg)]">
                          <span className="type-text-xs-semibold uppercase tracking-wider text-[var(--text-quarterary)]">
                            Who owes whom
                          </span>
                          {instructions.map((inst, idx) => (
                            <div
                              key={`${inst.from}-${idx}`}
                              className={cn(
                                "flex items-center justify-between type-text-xs-medium",
                                inst.settled
                                  ? "text-[var(--text-tertiary)] line-through"
                                  : "text-[var(--text-primary)]"
                              )}
                            >
                              <span className="inline-flex items-center gap-[var(--spacing-xs)]">
                                <span>{inst.from}</span>
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                <span>{inst.to}</span>
                              </span>
                              <span className="tabular-nums">
                                {formatMoney(inst.amount, currency, privacyMode)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {!allSettled && (
                      <div className="flex justify-end border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
                        <Button
                          size="sm"
                          hierarchy="secondary-color"
                          onClick={() => markSplitBillAllSettled(bill.id)}
                          iconLeading={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Mark All Settled
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Loan Modal */}
      <Modal
        open={loanModalOpen}
        onClose={() => {
          setLoanModalOpen(false);
          setEditingLoan(null);
        }}
        title={editingLoan ? "Edit Loan" : "Add Loan"}
        description="Track money lent, borrowed, or bank loans."
        icon={<Handshake className="h-5 w-5" aria-hidden="true" />}
      >
        {loanModalOpen && (
          <LoanFormFields
            key={editingLoan?.id ?? "new-loan"}
            editingLoan={editingLoan}
            currency={currency}
            onClose={() => {
              setLoanModalOpen(false);
              setEditingLoan(null);
            }}
          />
        )}
      </Modal>

      {/* Repayment Modal */}
      <Modal
        open={Boolean(repayingLoan)}
        onClose={() => setRepayingLoan(null)}
        title={repayingLoan ? `Repayment · ${repayingLoan.title}` : "Log Repayment"}
        description="Log a partial or full repayment and update the outstanding balance."
        icon={<Handshake className="h-5 w-5" aria-hidden="true" />}
        maxWidthClass="max-w-[var(--width-sm)]"
      >
        {repayingLoan && (
          <RepaymentFormFields
            key={repayingLoan.id}
            loan={repayingLoan}
            accounts={data.accounts}
            currency={currency}
            onClose={() => setRepayingLoan(null)}
          />
        )}
      </Modal>

      {/* Split Bill Modal */}
      <Modal
        open={splitModalOpen}
        onClose={() => setSplitModalOpen(false)}
        title="Split a Shared Bill"
        description="Divide a bill equally, by percentage, or by custom participant amounts."
        icon={<Scale className="h-5 w-5" aria-hidden="true" />}
        maxWidthClass="max-w-[var(--width-md)]"
      >
        {splitModalOpen && (
          <SplitBillFormFields
            currency={currency}
            onClose={() => setSplitModalOpen(false)}
          />
        )}
      </Modal>
    </div>
  );
}
