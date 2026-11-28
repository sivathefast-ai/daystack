"use client";

import {
  Check,
  Download,
  FileSpreadsheet,
  KeyRound,
  Moon,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useTheme } from "@/components/theme-provider";
import { Badge, Button, Input, Modal, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  formatCurrency,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from "@/lib/format";
import {
  exportAllProfilesBackupJson,
  importAllProfilesBackupJson,
  loadSampleProfileData,
  resetActiveProfileData,
  setProfilePinHash,
  updateProfilePreferences,
} from "../../storage/store";
import type { FinanceProfileData } from "../../types/finance";
import { hashPinCode } from "../../utils/phase4";
import { CsvImportModal } from "./csv-import-modal";

interface SettingsViewProps {
  data: FinanceProfileData;
  profileName: string;
  onLockNow: () => void;
}

export function SettingsView({
  data,
  profileName,
  onLockNow,
}: SettingsViewProps) {
  const { theme, setTheme } = useTheme();
  const { preferences } = data;

  const [budgetInput, setBudgetInput] = useState(
    String(preferences.monthlyBudget)
  );
  const [budgetSaved, setBudgetSaved] = useState(false);
  const [budgetError, setBudgetError] = useState<string | undefined>();

  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | undefined>();

  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [resetMode, setResetMode] = useState<"transactions-only" | "all" | null>(
    null
  );
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveBudget = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(budgetInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setBudgetError("Enter a valid positive budget limit.");
      return;
    }
    setBudgetError(undefined);
    updateProfilePreferences({ monthlyBudget: Math.round(parsed * 100) / 100 });
    setBudgetSaved(true);
    window.setTimeout(() => setBudgetSaved(false), 1800);
  };

  const handleSetPin = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^\d{4,6}$/.test(pinInput.trim())) {
      setPinError("Enter a 4 to 6 digit numeric PIN.");
      return;
    }
    const hashed = await hashPinCode(pinInput.trim());
    setProfilePinHash(hashed);
    setPinInput("");
    setPinError(undefined);
    setNotice({
      tone: "success",
      message: `PIN Lock enabled for ${profileName}.`,
    });
  };

  const handleExportJson = () => {
    const json = exportAllProfilesBackupJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "paisa-finance-backup.json";
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice({
      tone: "success",
      message: "Exported full multi-profile backup as JSON.",
    });
  };

  const handleImportJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const raw = await file.text();
    const res = importAllProfilesBackupJson(raw);
    if (!res.ok) {
      setNotice({ tone: "error", message: res.error });
      return;
    }
    setNotice({
      tone: "success",
      message: `Restored ${res.profileCount} profile(s) from JSON backup.`,
    });
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      {notice && (
        <div
          role="status"
          className={cn(
            "rounded-[var(--radius-md)] border px-[var(--spacing-xl)] py-[var(--spacing-lg)] type-text-sm-medium",
            notice.tone === "success"
              ? "border-[var(--utility-success-200)] bg-[var(--bg-success-primary)] text-[var(--text-success-primary)]"
              : "border-[var(--border-error)] bg-[var(--bg-error-primary)] text-[var(--text-error-primary)]"
          )}
        >
          {notice.message}
        </div>
      )}

      <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-2">
        {/* Currency & Period Preferences */}
        <section className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
          <div className="flex items-start justify-between gap-[var(--spacing-md)]">
            <div>
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                Currency, Periods &amp; Defaults
              </h2>
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                Isolated per profile ({profileName}).
              </p>
            </div>
            <Badge size="sm" color="brand">
              Auto-saved
            </Badge>
          </div>

          <div className="flex flex-col gap-[var(--spacing-xl)]">
            <Select
              label="Primary Currency"
              value={preferences.currency}
              onChange={(e) =>
                updateProfilePreferences({
                  currency: e.target.value as CurrencyCode,
                })
              }
              hint={`Formatted preview: ${formatCurrency(1234.5, preferences.currency)}`}
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </Select>

            <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
              <Select
                label="Week Starts On"
                value={String(preferences.weekStartsOn)}
                onChange={(e) =>
                  updateProfilePreferences({
                    weekStartsOn: Number(e.target.value) as 0 | 1,
                  })
                }
              >
                <option value="1">Monday</option>
                <option value="0">Sunday</option>
              </Select>

              <Select
                label="Month Cycle Start Day"
                value={String(preferences.monthStartsOn)}
                onChange={(e) =>
                  updateProfilePreferences({
                    monthStartsOn: Number(e.target.value),
                  })
                }
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={String(day)}>
                    Day {day}
                  </option>
                ))}
              </Select>
            </div>

            <Select
              label="Default Account for Quick Add"
              value={preferences.defaultAccountId}
              onChange={(e) =>
                updateProfilePreferences({ defaultAccountId: e.target.value })
              }
            >
              {data.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </Select>
          </div>
        </section>

        {/* Theme & Dashboard Widget Personalization */}
        <section className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
          <div>
            <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
              Appearance &amp; Dashboard Widgets
            </h2>
            <p className="type-text-sm-regular text-[var(--text-tertiary)]">
              Choose Light, Dark, or Pure Black mode and toggle Overview widgets.
            </p>
          </div>

          <div className="flex flex-col gap-[var(--spacing-xl)]">
            <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
              {(["light", "dark", "system"] as const).map((mode) => (
                <Button
                  key={mode}
                  size="sm"
                  hierarchy={
                    theme === mode && preferences.themeVariant !== "pure-black"
                      ? "primary"
                      : "secondary-gray"
                  }
                  onClick={() => {
                    updateProfilePreferences({ themeVariant: "default" });
                    setTheme(mode);
                  }}
                >
                  {mode[0].toUpperCase() + mode.slice(1)}
                </Button>
              ))}
              <Button
                size="sm"
                hierarchy={
                  preferences.themeVariant === "pure-black"
                    ? "primary"
                    : "secondary-gray"
                }
                onClick={() => {
                  setTheme("dark");
                  updateProfilePreferences({ themeVariant: "pure-black" });
                }}
                iconLeading={<Moon className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Pure Black
              </Button>
            </div>

            <div className="flex flex-col gap-[var(--spacing-xs)]">
              <span className="type-text-sm-medium text-[var(--text-secondary)]">
                Overview Dashboard Widgets
              </span>
              {(
                [
                  { key: "netWorth", label: "Net Worth & Cashflow KPI Cards" },
                  { key: "accounts", label: "Scrollable Account Cards" },
                  { key: "incomeVsExpense", label: "Income vs. Expense Chart" },
                  { key: "recentTransactions", label: "Recent Transactions List" },
                ] as const
              ).map((widget) => (
                <label
                  key={widget.key}
                  className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-xs)] cursor-pointer"
                >
                  <span className="type-text-sm-medium text-[var(--text-primary)]">
                    {widget.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={preferences.dashboardWidgets[widget.key]}
                    onChange={(e) =>
                      updateProfilePreferences({
                        dashboardWidgets: {
                          ...preferences.dashboardWidgets,
                          [widget.key]: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-[var(--bg-brand-solid)]"
                  />
                </label>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Privacy, PIN Lock & Monthly Target */}
      <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-2">
        <section className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                Privacy &amp; PIN Lock
              </h2>
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                Mask amounts on screen or protect this profile with a local PIN.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-[var(--fg-brand-primary)]" aria-hidden="true" />
          </div>

          <label className="flex items-center justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-lg)] cursor-pointer">
            <div>
              <p className="type-text-sm-semibold text-[var(--text-primary)]">
                Privacy Mode
              </p>
              <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                Hide all monetary values across dashboards and tables.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.privacyMode}
              onChange={(e) =>
                updateProfilePreferences({ privacyMode: e.target.checked })
              }
              className="h-4 w-4 accent-[var(--bg-brand-solid)]"
            />
          </label>

          {preferences.pinCodeHash ? (
            <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--utility-success-200)] bg-[var(--bg-success-primary)] px-[var(--spacing-xl)] py-[var(--spacing-lg)]">
              <div className="flex items-center gap-[var(--spacing-md)]">
                <KeyRound className="h-4 w-4 text-[var(--fg-success-primary)]" aria-hidden="true" />
                <span className="type-text-sm-semibold text-[var(--text-success-primary)]">
                  PIN Lock is active
                </span>
              </div>
              <div className="flex gap-[var(--spacing-md)]">
                <Button size="sm" hierarchy="secondary-gray" onClick={onLockNow}>
                  Lock Now
                </Button>
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  destructive
                  onClick={() => {
                    setProfilePinHash(undefined);
                    setNotice({
                      tone: "success",
                      message: `PIN Lock removed for ${profileName}.`,
                    });
                  }}
                >
                  Remove PIN
                </Button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSetPin}
              className="flex flex-wrap items-end gap-[var(--spacing-md)]"
            >
              <Input
                label="Set Profile PIN (4–6 digits)"
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="••••"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (pinError) setPinError(undefined);
                }}
                destructive={Boolean(pinError)}
                hint={pinError}
                className="flex-1"
              />
              <Button type="submit" size="md" hierarchy="primary">
                Enable PIN
              </Button>
            </form>
          )}
        </section>

        {/* Monthly Target */}
        <section className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
          <div>
            <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
              Monthly Spending Target
            </h2>
            <p className="type-text-sm-regular text-[var(--text-tertiary)]">
              Default target displayed on the Overview Monthly Expense card.
            </p>
          </div>

          <form
            onSubmit={handleSaveBudget}
            className="flex flex-col gap-[var(--spacing-xl)]"
          >
            <Input
              label={`Monthly Target (${preferences.currency})`}
              type="number"
              step="1"
              min="1"
              value={budgetInput}
              onChange={(e) => {
                setBudgetInput(e.target.value);
                if (budgetError) setBudgetError(undefined);
              }}
              destructive={Boolean(budgetError)}
              hint={
                budgetError ??
                `Active target: ${formatCurrency(preferences.monthlyBudget, preferences.currency)}`
              }
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                size="md"
                hierarchy="primary"
                iconLeading={
                  budgetSaved ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : undefined
                }
              >
                {budgetSaved ? "Saved" : "Save Target"}
              </Button>
            </div>
          </form>
        </section>
      </div>

      {/* Backup, Guided CSV Import & Reset */}
      <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
        <div>
          <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
            Import, Backup &amp; Reset
          </h2>
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            Import transactions from CSV with column mapping, back up all profiles as JSON, or reset data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--spacing-lg)]">
          <Button
            size="md"
            hierarchy="primary"
            onClick={() => setCsvImportOpen(true)}
            iconLeading={<FileSpreadsheet className="h-4 w-4" aria-hidden="true" />}
          >
            Guided CSV Import
          </Button>

          <Button
            size="md"
            hierarchy="secondary-gray"
            onClick={handleExportJson}
            iconLeading={<Download className="h-4 w-4" aria-hidden="true" />}
          >
            Export JSON Backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />
          <Button
            size="md"
            hierarchy="secondary-gray"
            onClick={() => fileInputRef.current?.click()}
            iconLeading={<Upload className="h-4 w-4" aria-hidden="true" />}
          >
            Restore JSON Backup
          </Button>
          <Button
            size="md"
            hierarchy="secondary-color"
            onClick={() => {
              loadSampleProfileData();
              setNotice({
                tone: "success",
                message: `Loaded sample data into ${profileName}.`,
              });
            }}
            iconLeading={<Sparkles className="h-4 w-4" aria-hidden="true" />}
          >
            Load Sample Data
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
          <span className="type-text-xs-regular text-[var(--text-tertiary)]">
            Reset options affect the active profile ({profileName}).
          </span>
          <div className="flex flex-wrap gap-[var(--spacing-md)]">
            <Button
              size="md"
              hierarchy="secondary-gray"
              destructive
              disabled={data.transactions.length === 0}
              onClick={() => setResetMode("transactions-only")}
            >
              Clear Transactions
            </Button>
            <Button
              size="md"
              hierarchy="primary"
              destructive
              onClick={() => setResetMode("all")}
              iconLeading={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            >
              Reset Profile Data
            </Button>
          </div>
        </div>
      </section>

      <CsvImportModal
        open={csvImportOpen}
        data={data}
        onClose={() => setCsvImportOpen(false)}
        onImported={(count) =>
          setNotice({
            tone: "success",
            message: `Imported ${count} transaction(s) from CSV into ${profileName}.`,
          })
        }
      />

      <Modal
        open={resetMode !== null}
        onClose={() => setResetMode(null)}
        title={
          resetMode === "all"
            ? `Reset ${profileName} profile?`
            : "Clear all transactions?"
        }
        description={
          resetMode === "all"
            ? "This resets accounts, assets, transactions, and settings for this profile."
            : "This deletes all transactions in this profile while keeping accounts and settings."
        }
        icon={<Trash2 className="h-5 w-5 text-[var(--fg-error-primary)]" aria-hidden="true" />}
        maxWidthClass="max-w-[var(--width-xs)]"
        footer={
          <>
            <Button hierarchy="secondary-gray" onClick={() => setResetMode(null)}>
              Cancel
            </Button>
            <Button
              hierarchy="primary"
              destructive
              onClick={() => {
                if (resetMode) {
                  resetActiveProfileData(resetMode);
                  setNotice({
                    tone: "success",
                    message:
                      resetMode === "all"
                        ? `Reset ${profileName} profile to defaults.`
                        : `Cleared transactions for ${profileName}.`,
                  });
                }
                setResetMode(null);
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="type-text-sm-regular text-[var(--text-tertiary)]">
          Export a JSON backup first if you want to keep a copy.
        </p>
      </Modal>
    </div>
  );
}
