"use client";

import {
  BellRing,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  List,
  Pencil,
  Plus,
  Repeat,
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
  addSubscriptionItem,
  deleteSubscriptionItem,
  recordSubscriptionPayment,
  updateSubscriptionItem,
  useTodayIsoDate,
} from "../../storage/store";
import type {
  Account,
  FinanceCategory,
  FinanceProfileData,
  RecurrenceFrequency,
  SubscriptionItem,
} from "../../types/finance";
import { formatMoney, resolveCategory } from "../../utils/finance";
import {
  computeRecurringCosts,
  getSubscriptionOccurrencesInMonth,
  getUpcomingDueSubscriptions,
} from "../../utils/phase3";
import { FinanceIcon } from "../icons";

interface SubscriptionsViewProps {
  data: FinanceProfileData;
}

interface SubModalProps {
  open: boolean;
  editingSub: SubscriptionItem | null;
  accounts: Account[];
  categories: FinanceCategory[];
  currency: FinanceProfileData["preferences"]["currency"];
  onClose: () => void;
}

function SubscriptionFormFields({
  editingSub,
  accounts,
  categories,
  currency,
  onClose,
}: Omit<SubModalProps, "open">) {
  const expenseCategories = categories.filter((c) => c.kind === "expense");
  const [name, setName] = useState(editingSub?.name ?? "");
  const [amount, setAmount] = useState(
    editingSub ? String(editingSub.amount) : ""
  );
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(
    editingSub?.frequency ?? "monthly"
  );
  const [nextDueDate, setNextDueDate] = useState(
    editingSub?.nextDueDate ?? getTodayIsoDate()
  );
  const [accountId, setAccountId] = useState(
    editingSub?.accountId ?? accounts[0]?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState(
    editingSub?.categoryId ??
      expenseCategories.find((c) => c.id === "subscriptions")?.id ??
      expenseCategories[0]?.id ??
      "other"
  );
  const [active, setActive] = useState(editingSub?.active ?? true);
  const [notes, setNotes] = useState(editingSub?.notes ?? "");
  const [errors, setErrors] = useState<{ name?: string; amount?: string }>({});

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsedAmount = Number(amount);
    const nextErrors: { name?: string; amount?: string } = {};
    if (!name.trim()) nextErrors.name = "Enter a subscription or bill name.";
    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = "Enter a valid amount greater than 0.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      name: name.trim(),
      amount: parsedAmount,
      frequency,
      nextDueDate,
      accountId,
      categoryId,
      active,
      notes: notes.trim() || undefined,
    };

    if (editingSub) {
      updateSubscriptionItem(editingSub.id, payload);
    } else {
      addSubscriptionItem(payload);
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      <Input
        label="Subscription / Bill Name"
        placeholder="e.g., Netflix, Gym, Rent, Cloud Backup"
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
          label={`Amount (${currency})`}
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
          label="Billing Frequency"
          value={frequency}
          onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
        >
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </Select>
      </div>

      <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-3">
        <Input
          label="Next Due Date"
          type="date"
          value={nextDueDate}
          onChange={(e) => setNextDueDate(e.target.value)}
        />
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
        <Select
          label="Category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          {expenseCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label}
            </option>
          ))}
        </Select>
      </div>

      <Input
        label="Notes (optional)"
        placeholder="Plan tier, auto-pay info..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      <label className="inline-flex items-center gap-[var(--spacing-md)] type-text-sm-medium text-[var(--text-secondary)] cursor-pointer">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="h-4 w-4 accent-[var(--bg-brand-solid)]"
        />
        Active recurring schedule (include in reminders &amp; monthly average)
      </label>

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          {editingSub ? "Save Subscription" : "Add Subscription"}
        </Button>
      </div>
    </form>
  );
}

export function SubscriptionsView({ data }: SubscriptionsViewProps) {
  const { currency, privacyMode, weekStartsOn } = data.preferences;
  const todayIso = useTodayIsoDate();

  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<SubscriptionItem | null>(null);

  const initialYear = todayIso ? Number(todayIso.slice(0, 4)) : 2026;
  const initialMonth = todayIso ? Number(todayIso.slice(5, 7)) - 1 : 0;
  const [calMonthOffset, setCalMonthOffset] = useState(0);
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const activeCalendarDate = useMemo(() => {
    const d = new Date(initialYear, initialMonth + calMonthOffset, 1);
    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      label: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    };
  }, [initialYear, initialMonth, calMonthOffset]);

  const costs = useMemo(
    () => computeRecurringCosts(data.subscriptions),
    [data.subscriptions]
  );

  const dueAlerts = useMemo(
    () => getUpcomingDueSubscriptions(data.subscriptions, todayIso, 7),
    [data.subscriptions, todayIso]
  );

  const occurrences = useMemo(
    () =>
      getSubscriptionOccurrencesInMonth(
        data.subscriptions,
        activeCalendarDate.year,
        activeCalendarDate.month
      ),
    [data.subscriptions, activeCalendarDate.year, activeCalendarDate.month]
  );

  const accountMap = useMemo(
    () => Object.fromEntries(data.accounts.map((a) => [a.id, a])),
    [data.accounts]
  );

  const weekdayLabels =
    weekStartsOn === 1
      ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(
      activeCalendarDate.year,
      activeCalendarDate.month,
      1
    );
    const daysInMonth = new Date(
      activeCalendarDate.year,
      activeCalendarDate.month + 1,
      0
    ).getDate();
    const startOffset = (firstOfMonth.getDay() - weekStartsOn + 7) % 7;

    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ iso: null, day: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const m = String(activeCalendarDate.month + 1).padStart(2, "0");
      const dStr = String(day).padStart(2, "0");
      cells.push({
        iso: `${activeCalendarDate.year}-${m}-${dStr}`,
        day,
      });
    }
    return cells;
  }, [activeCalendarDate.year, activeCalendarDate.month, weekStartsOn]);

  const effectiveSelectedDay = selectedDayIso ?? todayIso;
  const selectedDayBills = effectiveSelectedDay
    ? occurrences[effectiveSelectedDay] ?? []
    : [];

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      {/* Header & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
        <div>
          <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
            Subscriptions &amp; Recurring Bills
          </h2>
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            Track recurring bills, upcoming renewal alerts, and monthly average recurring spend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
          <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xs)]">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "inline-flex items-center gap-[var(--spacing-xs)] rounded-[var(--radius-sm)] px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-sm-semibold cursor-pointer",
                viewMode === "list"
                  ? "bg-[var(--bg-brand-primary)] text-[var(--text-brand-secondary)]"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
              )}
            >
              <List className="h-4 w-4" aria-hidden="true" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={cn(
                "inline-flex items-center gap-[var(--spacing-xs)] rounded-[var(--radius-sm)] px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-sm-semibold cursor-pointer",
                viewMode === "calendar"
                  ? "bg-[var(--bg-brand-primary)] text-[var(--text-brand-secondary)]"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
              )}
            >
              <CalendarIcon className="h-4 w-4" aria-hidden="true" />
              Calendar
            </button>
          </div>

          <Button
            size="md"
            hierarchy="primary"
            onClick={() => {
              setEditingSub(null);
              setModalOpen(true);
            }}
            iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Add Subscription
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Monthly Average Cost"
          value={formatMoney(costs.monthlyAverage, currency, privacyMode)}
          supportingText="Normalized across all frequencies"
        />
        <MetricCard
          label="Projected Yearly Cost"
          value={formatMoney(costs.annualProjected, currency, privacyMode)}
          supportingText="Estimated 12-month recurring spend"
        />
        <MetricCard
          label="Active Subscriptions"
          value={String(costs.activeCount)}
          supportingText={`${data.subscriptions.length} total configured`}
        />
        <MetricCard
          label="Due Within 7 Days"
          value={String(dueAlerts.length)}
          supportingText={
            dueAlerts.length > 0
              ? "Action needed soon"
              : "All upcoming bills clear"
          }
        />
      </div>

      {/* Upcoming / Overdue Renewal Reminders */}
      {dueAlerts.length > 0 && (
        <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--utility-warning-200)] bg-[var(--bg-warning-primary)] p-[var(--spacing-2xl)]">
          <div className="flex items-center gap-[var(--spacing-md)]">
            <BellRing
              className="h-5 w-5 text-[var(--fg-warning-primary)]"
              aria-hidden="true"
            />
            <span className="type-text-sm-semibold text-[var(--text-warning-primary)]">
              Renewal Reminders ({dueAlerts.length})
            </span>
          </div>
          <div className="grid gap-[var(--spacing-md)] sm:grid-cols-2">
            {dueAlerts.map(({ subscription, daysUntilDue }) => (
              <div
                key={subscription.id}
                className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] px-[var(--spacing-lg)] py-[var(--spacing-md)]"
              >
                <div>
                  <p className="type-text-sm-semibold text-[var(--text-primary)]">
                    {subscription.name} ·{" "}
                    {formatMoney(subscription.amount, currency, privacyMode)}
                  </p>
                  <p className="type-text-xs-medium text-[var(--text-tertiary)]">
                    {daysUntilDue < 0
                      ? `Overdue by ${Math.abs(daysUntilDue)} day(s)`
                      : daysUntilDue === 0
                        ? "Due today"
                        : `Due in ${daysUntilDue} day(s)`}{" "}
                    ({formatLocalDate(subscription.nextDueDate)})
                  </p>
                </div>
                <Button
                  size="sm"
                  hierarchy="secondary-color"
                  onClick={() =>
                    recordSubscriptionPayment(subscription.id, todayIso)
                  }
                  iconLeading={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Mark Paid
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* List View or Interactive Calendar View */}
      {data.subscriptions.length === 0 ? (
        <EmptyState
          icon={<Repeat className="h-6 w-6" aria-hidden="true" />}
          title="No subscriptions or recurring bills yet"
          description="Add streaming plans, rent, utilities, or memberships to see monthly averages and upcoming calendar reminders."
          actions={
            <Button
              size="lg"
              hierarchy="primary"
              onClick={() => {
                setEditingSub(null);
                setModalOpen(true);
              }}
              iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Add First Subscription
            </Button>
          }
        />
      ) : viewMode === "list" ? (
        <div className="grid gap-[var(--spacing-2xl)] md:grid-cols-2">
          {data.subscriptions.map((sub) => {
            const cat = resolveCategory(data.categories, sub.categoryId);
            const acc = accountMap[sub.accountId];
            return (
              <div
                key={sub.id}
                className={cn(
                  "flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]",
                  !sub.active && "opacity-65"
                )}
              >
                <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                  <div className="flex items-center gap-[var(--spacing-lg)]">
                    <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] text-[var(--fg-brand-primary)]">
                      <FinanceIcon name={cat.icon} className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-[var(--spacing-xs)]">
                        <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                          {sub.name}
                        </h3>
                        <Badge size="sm" color={sub.active ? "brand" : "gray"}>
                          {sub.frequency}
                        </Badge>
                        {!sub.active && (
                          <Badge size="sm" color="gray">
                            Paused
                          </Badge>
                        )}
                      </div>
                      <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                        Next due: {formatLocalDate(sub.nextDueDate)} ·{" "}
                        {acc?.name ?? "Account"}
                      </p>
                    </div>
                  </div>
                  <span className="type-text-lg-semibold tabular-nums text-[var(--text-primary)]">
                    {formatMoney(sub.amount, currency, privacyMode)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
                  <Button
                    size="sm"
                    hierarchy="secondary-color"
                    disabled={!sub.active}
                    onClick={() => recordSubscriptionPayment(sub.id, todayIso)}
                    iconLeading={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    Record Payment &amp; Advance
                  </Button>

                  <div className="flex items-center gap-[var(--spacing-md)]">
                    <Button
                      size="sm"
                      hierarchy="tertiary-gray"
                      onClick={() => {
                        setEditingSub(sub);
                        setModalOpen(true);
                      }}
                      className="px-[var(--spacing-md)]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      hierarchy="tertiary-gray"
                      destructive
                      onClick={() => deleteSubscriptionItem(sub.id)}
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
      ) : (
        /* Interactive Calendar View */
        <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
          <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)] lg:col-span-8">
            <div className="flex items-center justify-between">
              <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                {activeCalendarDate.label}
              </h3>
              <div className="flex items-center gap-[var(--spacing-md)]">
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  onClick={() => setCalMonthOffset((o) => o - 1)}
                  aria-label="Previous month"
                  className="px-[var(--spacing-md)]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  onClick={() => {
                    setCalMonthOffset(0);
                    setSelectedDayIso(todayIso || null);
                  }}
                >
                  Today
                </Button>
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  onClick={() => setCalMonthOffset((o) => o + 1)}
                  aria-label="Next month"
                  className="px-[var(--spacing-md)]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-[var(--spacing-xs)] text-center">
              {weekdayLabels.map((lbl) => (
                <div
                  key={lbl}
                  className="py-[var(--spacing-xs)] type-text-xs-semibold text-[var(--text-tertiary)]"
                >
                  {lbl}
                </div>
              ))}

              {calendarCells.map((cell, idx) => {
                if (!cell.iso || cell.day === null) {
                  return <div key={`empty-${idx}`} className="h-20 rounded-[var(--radius-md)]" />;
                }
                const dayBills = occurrences[cell.iso] ?? [];
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === effectiveSelectedDay;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDayIso(cell.iso)}
                    className={cn(
                      "flex h-20 flex-col items-start justify-between rounded-[var(--radius-md)] border p-[var(--spacing-xs)] text-left transition-colors cursor-pointer",
                      isSelected
                        ? "border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary_alt)]"
                        : "border-[var(--border-secondary)] bg-[var(--bg-primary)] hover:bg-[var(--bg-primary_hover)]"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-full)] type-text-xs-semibold",
                        isToday
                          ? "bg-[var(--bg-brand-solid)] text-[var(--text-white)]"
                          : "text-[var(--text-secondary)]"
                      )}
                    >
                      {cell.day}
                    </span>

                    {dayBills.length > 0 && (
                      <div className="flex w-full flex-col gap-[2px] overflow-hidden">
                        {dayBills.slice(0, 2).map((bill) => (
                          <span
                            key={bill.id}
                            className="truncate rounded-[var(--radius-xxs)] bg-[var(--utility-brand-50)] px-1 type-text-xs-medium text-[var(--utility-brand-700)]"
                          >
                            {bill.name}
                          </span>
                        ))}
                        {dayBills.length > 2 && (
                          <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                            +{dayBills.length - 2} more
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Details */}
          <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)] lg:col-span-4">
            <div>
              <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                {effectiveSelectedDay
                  ? formatLocalDate(effectiveSelectedDay)
                  : "Select a day"}
              </h3>
              <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                {selectedDayBills.length} scheduled payment(s)
              </p>
            </div>

            {selectedDayBills.length === 0 ? (
              <p className="py-[var(--spacing-3xl)] text-center type-text-sm-regular text-[var(--text-tertiary)]">
                No subscriptions due on this date.
              </p>
            ) : (
              <div className="flex flex-col gap-[var(--spacing-md)]">
                {selectedDayBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {bill.name}
                      </span>
                      <span className="type-text-sm-semibold tabular-nums text-[var(--text-primary)]">
                        {formatMoney(bill.amount, currency, privacyMode)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-[var(--spacing-xs)]">
                      <Badge size="sm" color="brand">
                        {bill.frequency}
                      </Badge>
                      <Button
                        size="sm"
                        hierarchy="secondary-color"
                        onClick={() =>
                          recordSubscriptionPayment(bill.id, effectiveSelectedDay)
                        }
                      >
                        Mark Paid
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingSub(null);
        }}
        title={editingSub ? "Edit Subscription" : "Add Subscription / Bill"}
        description="Configure recurring frequency, due date, and payment account."
        icon={<Repeat className="h-5 w-5" aria-hidden="true" />}
      >
        {modalOpen && (
          <SubscriptionFormFields
            key={editingSub?.id ?? "new-sub"}
            editingSub={editingSub}
            accounts={data.accounts}
            categories={data.categories}
            currency={currency}
            onClose={() => {
              setModalOpen(false);
              setEditingSub(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
