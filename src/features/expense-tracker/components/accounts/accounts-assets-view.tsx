"use client";

import { Landmark, Pencil, Plus, Trash2, TrendingUp, Wallet } from "lucide-react";
import { useState } from "react";
import { Badge, Button, EmptyState, MetricCard } from "@/components/ui";
import {
  addAccount,
  addAsset,
  deleteAccount,
  deleteAsset,
  updateAccount,
  updateAsset,
} from "../../storage/store";
import {
  ACCOUNT_KIND_META,
  ASSET_KIND_META,
  type Account,
  type Asset,
  type FinanceProfileData,
} from "../../types/finance";
import { formatMoney, type DashboardMetrics } from "../../utils/finance";
import { FinanceIcon } from "../icons";
import { AccountModal } from "./account-modal";
import { AssetModal } from "./asset-modal";

interface AccountsAssetsViewProps {
  data: FinanceProfileData;
  metrics: DashboardMetrics;
}

export function AccountsAssetsView({ data, metrics }: AccountsAssetsViewProps) {
  const { currency, privacyMode } = data.preferences;

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);

  return (
    <div className="flex flex-col gap-[var(--spacing-4xl)]">
      {/* Top Net Worth Breakdown */}
      <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-3">
        <MetricCard
          label="Total Accounts Balance"
          value={formatMoney(metrics.totalAccountBalance, currency, privacyMode)}
          supportingText={`${data.accounts.length} active account(s)`}
          icon={<Wallet className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Total Assets Valuation"
          value={formatMoney(metrics.totalAssets, currency, privacyMode)}
          supportingText={`${data.assets.length} tracked asset(s)`}
          icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Net Worth"
          value={formatMoney(metrics.netWorth, currency, privacyMode)}
          supportingText="Accounts + Assets + Lent − Borrowed"
          icon={<Landmark className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      {/* Accounts Section */}
      <section className="flex flex-col gap-[var(--spacing-2xl)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
          <div>
            <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
              Accounts
            </h2>
            <p className="type-text-sm-regular text-[var(--text-tertiary)]">
              Current balances update automatically from income, expenses, and transfers.
            </p>
          </div>
          <Button
            size="md"
            hierarchy="primary"
            onClick={() => {
              setEditingAccount(null);
              setAccountModalOpen(true);
            }}
            iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Add Account
          </Button>
        </div>

        <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-3">
          {data.accounts.map((acc) => {
            const currentBal = metrics.accountBalances[acc.id] ?? acc.initialBalance;
            const kindMeta = ACCOUNT_KIND_META[acc.kind];
            return (
              <div
                key={acc.id}
                className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
              >
                <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                  <div className="flex items-center gap-[var(--spacing-lg)]">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-secondary)] text-[var(--fg-brand-primary)]">
                      <FinanceIcon name={acc.icon} className="h-5 w-5" />
                    </div>
                    <div className="flex flex-col gap-[var(--spacing-xxs)]">
                      <span className="type-text-md-semibold text-[var(--text-primary)]">
                        {acc.name}
                      </span>
                      <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {acc.institution ? `${acc.institution} · ` : ""}
                        {kindMeta.label}
                      </span>
                    </div>
                  </div>
                  <Badge size="sm" color={acc.color}>
                    {acc.currency}
                  </Badge>
                </div>

                <div className="flex flex-col gap-[var(--spacing-xxs)]">
                  <span className="type-display-xs-semibold tabular-nums text-[var(--text-primary)]">
                    {formatMoney(currentBal, acc.currency, privacyMode)}
                  </span>
                  <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                    Initial: {formatMoney(acc.initialBalance, acc.currency, privacyMode)}
                    {!acc.includeInNetWorth ? " · Excluded from Net Worth" : ""}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
                  <Button
                    size="sm"
                    hierarchy="secondary-gray"
                    onClick={() => {
                      setEditingAccount(acc);
                      setAccountModalOpen(true);
                    }}
                    iconLeading={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    Edit
                  </Button>
                  {data.accounts.length > 1 && (
                    <Button
                      size="sm"
                      hierarchy="tertiary-gray"
                      destructive
                      onClick={() => deleteAccount(acc.id)}
                      aria-label={`Delete ${acc.name}`}
                      className="px-[var(--spacing-md)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Non-Cash Assets Section */}
      <section className="flex flex-col gap-[var(--spacing-2xl)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
          <div>
            <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
              Assets &amp; Investments
            </h2>
            <p className="type-text-sm-regular text-[var(--text-tertiary)]">
              Track stocks, mutual funds, gold, real estate, and updated valuations.
            </p>
          </div>
          <Button
            size="md"
            hierarchy="secondary-color"
            onClick={() => {
              setEditingAsset(null);
              setAssetModalOpen(true);
            }}
            iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Add Asset
          </Button>
        </div>

        {data.assets.length === 0 ? (
          <EmptyState
            icon={<TrendingUp className="h-6 w-6" aria-hidden="true" />}
            title="No non-cash assets tracked yet"
            description="Add stocks, mutual funds, gold, or property to include them in your Net Worth calculation."
            actions={
              <Button
                size="md"
                hierarchy="primary"
                onClick={() => {
                  setEditingAsset(null);
                  setAssetModalOpen(true);
                }}
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Add First Asset
              </Button>
            }
          />
        ) : (
          <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-3">
            {data.assets.map((asset) => {
              const kindMeta = ASSET_KIND_META[asset.kind];
              return (
                <div
                  key={asset.id}
                  className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
                >
                  <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                    <div className="flex items-center gap-[var(--spacing-lg)]">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-secondary)] text-[var(--fg-brand-primary)]">
                        <FinanceIcon name={asset.icon} className="h-5 w-5" />
                      </div>
                      <div className="flex flex-col gap-[var(--spacing-xxs)]">
                        <span className="type-text-md-semibold text-[var(--text-primary)]">
                          {asset.name}
                        </span>
                        <Badge size="sm" color={asset.color}>
                          {kindMeta.label}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-[var(--spacing-xxs)]">
                    <span className="type-display-xs-semibold tabular-nums text-[var(--text-primary)]">
                      {formatMoney(asset.valuation, currency, privacyMode)}
                    </span>
                    {asset.notes && (
                      <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {asset.notes}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      onClick={() => {
                        setEditingAsset(asset);
                        setAssetModalOpen(true);
                      }}
                      iconLeading={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      Update Valuation
                    </Button>
                    <Button
                      size="sm"
                      hierarchy="tertiary-gray"
                      destructive
                      onClick={() => deleteAsset(asset.id)}
                      aria-label={`Delete ${asset.name}`}
                      className="px-[var(--spacing-md)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <AccountModal
        open={accountModalOpen}
        editingAccount={editingAccount}
        defaultCurrency={currency}
        onClose={() => {
          setAccountModalOpen(false);
          setEditingAccount(null);
        }}
        onSave={(input) => {
          if (editingAccount) {
            updateAccount(editingAccount.id, input);
          } else {
            addAccount(input);
          }
        }}
      />

      <AssetModal
        open={assetModalOpen}
        editingAsset={editingAsset}
        currency={currency}
        onClose={() => {
          setAssetModalOpen(false);
          setEditingAsset(null);
        }}
        onSave={(input) => {
          if (editingAsset) {
            updateAsset(editingAsset.id, input);
          } else {
            addAsset(input);
          }
        }}
      />
    </div>
  );
}
