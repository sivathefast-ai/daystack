import type { BadgeColor } from "@/components/ui/badge";
import type { CurrencyCode } from "@/lib/format";

export type TransactionType = "expense" | "income" | "transfer";

export type AccountKind = "bank" | "cash" | "credit-card" | "digital-wallet";

export type AssetKind =
  | "stocks"
  | "mutual-funds"
  | "gold"
  | "real-estate"
  | "crypto"
  | "other";

export type FinanceIconName =
  | "landmark"
  | "wallet"
  | "credit-card"
  | "smartphone"
  | "trending-up"
  | "bar-chart"
  | "coins"
  | "building"
  | "gem"
  | "utensils"
  | "coffee"
  | "car"
  | "plane"
  | "home"
  | "shopping-bag"
  | "heart-pulse"
  | "dumbbell"
  | "film"
  | "music"
  | "repeat"
  | "briefcase"
  | "graduation-cap"
  | "gift"
  | "paw-print"
  | "sparkles"
  | "dollar-sign"
  | "piggy-bank"
  | "tag";

export type PaymentMethod =
  | "Card"
  | "Cash"
  | "Bank Transfer"
  | "Digital Wallet";

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  initialBalance: number;
  currency: CurrencyCode;
  color: BadgeColor;
  icon: FinanceIconName;
  institution?: string;
  includeInNetWorth: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AccountInput {
  name: string;
  kind: AccountKind;
  initialBalance: number;
  currency: CurrencyCode;
  color: BadgeColor;
  icon: FinanceIconName;
  institution?: string;
  includeInNetWorth: boolean;
}

export interface Asset {
  id: string;
  name: string;
  kind: AssetKind;
  valuation: number;
  color: BadgeColor;
  icon: FinanceIconName;
  notes?: string;
  updatedAt: string;
  createdAt: string;
}

export interface AssetInput {
  name: string;
  kind: AssetKind;
  valuation: number;
  color: BadgeColor;
  icon: FinanceIconName;
  notes?: string;
}

export interface SubCategory {
  id: string;
  name: string;
}

export interface FinanceCategory {
  id: string;
  label: string;
  kind: "expense" | "income";
  badgeColor: BadgeColor;
  barColorVar: string;
  icon: FinanceIconName;
  subCategories: SubCategory[];
  isCustom?: boolean;
}

export interface LabelTag {
  id: string;
  name: string;
  color: BadgeColor;
}

export interface PersonEntity {
  id: string;
  name: string;
  email?: string;
  notes?: string;
}

export interface PlaceEntity {
  id: string;
  name: string;
  address?: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  accountId: string;
  toAccountId?: string; // for transfers
  categoryId: string;
  subCategoryId?: string;
  labelIds: string[];
  personId?: string;
  placeId?: string;
  goalId?: string;
  loanId?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  receiptImageDataUrl?: string;
  receiptFileName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionInput {
  type: TransactionType;
  title: string;
  amount: number;
  date: string;
  accountId: string;
  toAccountId?: string;
  categoryId: string;
  subCategoryId?: string;
  labelIds?: string[];
  personId?: string;
  placeId?: string;
  goalId?: string;
  loanId?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  receiptImageDataUrl?: string;
  receiptFileName?: string;
}

export interface TransactionTemplate {
  id: string;
  name: string;
  type: TransactionType;
  title: string;
  amount: number;
  accountId: string;
  toAccountId?: string;
  categoryId: string;
  notes?: string;
  createdAt: string;
}

export type BudgetPeriod =
  | "daily"
  | "weekly"
  | "monthly"
  | "yearly"
  | "custom";

export interface BudgetItem {
  id: string;
  name: string;
  amount: number;
  period: BudgetPeriod;
  categoryIds: string[];
  rolloverEnabled: boolean;
  startDate?: string;
  endDate?: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  deadline?: string;
  color: BadgeColor;
  icon: FinanceIconName;
  createdAt: string;
}

export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface SubscriptionItem {
  id: string;
  name: string;
  amount: number;
  frequency: RecurrenceFrequency;
  nextDueDate: string;
  accountId: string;
  categoryId: string;
  active: boolean;
  notes?: string;
}

export type LoanDirection = "lent" | "borrowed" | "bank-loan";

export interface LoanRepayment {
  id: string;
  amount: number;
  date: string;
  note?: string;
}

export interface LoanItem {
  id: string;
  title: string;
  direction: LoanDirection;
  counterparty: string;
  principal: number;
  dueDate?: string;
  settled: boolean;
  repayments: LoanRepayment[];
  notes?: string;
}

export type SplitMode = "equal" | "percentage" | "custom";

export interface SplitParticipant {
  id: string;
  name: string;
  shareAmount: number;
  sharePercent?: number;
  settled: boolean;
}

export interface SplitBill {
  id: string;
  title: string;
  totalAmount: number;
  paidBy: string;
  mode: SplitMode;
  date: string;
  participants: SplitParticipant[];
}

export interface ProfilePreferences {
  currency: CurrencyCode;
  monthlyBudget: number;
  budgetWarningThreshold: number;
  defaultAccountId: string;
  defaultPaymentMethod: PaymentMethod;
  weekStartsOn: 0 | 1; // 0 Sun, 1 Mon
  monthStartsOn: number; // 1..28
  privacyMode: boolean;
  pinCodeHash?: string;
  excludedReportCategoryIds: string[];
  themeVariant: "default" | "pure-black";
  dashboardWidgets: {
    netWorth: boolean;
    accounts: boolean;
    incomeVsExpense: boolean;
    recentTransactions: boolean;
  };
}

export interface FinanceProfileData {
  accounts: Account[];
  assets: Asset[];
  transactions: Transaction[];
  templates: TransactionTemplate[];
  categories: FinanceCategory[];
  labels: LabelTag[];
  people: PersonEntity[];
  places: PlaceEntity[];
  budgets: BudgetItem[];
  goals: SavingsGoal[];
  subscriptions: SubscriptionItem[];
  loans: LoanItem[];
  splitBills: SplitBill[];
  preferences: ProfilePreferences;
}

export interface ProfileMeta {
  id: string;
  name: string;
  kind: "personal" | "business" | "custom";
  color: BadgeColor;
  createdAt: string;
}

export interface FinanceRootState {
  activeProfileId: string;
  profiles: ProfileMeta[];
  dataByProfile: Record<string, FinanceProfileData>;
}

export const COLOR_OPTIONS: Array<{
  color: BadgeColor;
  label: string;
  barColorVar: string;
}> = [
  { color: "brand", label: "Brand", barColorVar: "var(--palette-brand-500)" },
  { color: "blue", label: "Blue", barColorVar: "var(--palette-blue-500)" },
  { color: "indigo", label: "Indigo", barColorVar: "var(--palette-indigo-500)" },
  { color: "purple", label: "Purple", barColorVar: "var(--palette-purple-500)" },
  { color: "success", label: "Green", barColorVar: "var(--palette-success-500)" },
  { color: "orange", label: "Orange", barColorVar: "var(--palette-orange-500)" },
  { color: "warning", label: "Amber", barColorVar: "var(--palette-warning-500)" },
  { color: "pink", label: "Pink", barColorVar: "var(--palette-pink-500)" },
  { color: "error", label: "Red", barColorVar: "var(--palette-error-500)" },
  { color: "blue-light", label: "Sky", barColorVar: "var(--palette-blue-light-500)" },
  { color: "gray-blue", label: "Slate", barColorVar: "var(--palette-gray-blue-500)" },
  { color: "gray", label: "Gray", barColorVar: "var(--palette-gray-light-500)" },
];

export const ACCOUNT_KIND_META: Record<
  AccountKind,
  { label: string; defaultIcon: FinanceIconName; defaultColor: BadgeColor }
> = {
  bank: { label: "Bank Account", defaultIcon: "landmark", defaultColor: "blue" },
  cash: { label: "Cash", defaultIcon: "wallet", defaultColor: "success" },
  "credit-card": {
    label: "Credit Card",
    defaultIcon: "credit-card",
    defaultColor: "purple",
  },
  "digital-wallet": {
    label: "Digital Wallet",
    defaultIcon: "smartphone",
    defaultColor: "brand",
  },
};

export const ASSET_KIND_META: Record<
  AssetKind,
  { label: string; defaultIcon: FinanceIconName; defaultColor: BadgeColor }
> = {
  stocks: { label: "Stocks", defaultIcon: "trending-up", defaultColor: "success" },
  "mutual-funds": {
    label: "Mutual Funds",
    defaultIcon: "bar-chart",
    defaultColor: "indigo",
  },
  gold: { label: "Gold & Metals", defaultIcon: "gem", defaultColor: "warning" },
  "real-estate": {
    label: "Real Estate",
    defaultIcon: "building",
    defaultColor: "blue",
  },
  crypto: { label: "Crypto", defaultIcon: "coins", defaultColor: "orange" },
  other: { label: "Other Asset", defaultIcon: "piggy-bank", defaultColor: "gray" },
};

export const DEFAULT_FINANCE_CATEGORIES: FinanceCategory[] = [
  {
    id: "food",
    label: "Food & Dining",
    kind: "expense",
    badgeColor: "orange",
    barColorVar: "var(--palette-orange-500)",
    icon: "utensils",
    subCategories: [
      { id: "groceries", name: "Groceries" },
      { id: "restaurants", name: "Restaurants" },
      { id: "coffee", name: "Coffee & Cafes" },
    ],
  },
  {
    id: "transport",
    label: "Transport",
    kind: "expense",
    badgeColor: "blue",
    barColorVar: "var(--palette-blue-500)",
    icon: "car",
    subCategories: [
      { id: "fuel", name: "Fuel" },
      { id: "transit", name: "Public Transit" },
      { id: "rideshare", name: "Cab & Rideshare" },
    ],
  },
  {
    id: "housing",
    label: "Housing & Utilities",
    kind: "expense",
    badgeColor: "indigo",
    barColorVar: "var(--palette-indigo-500)",
    icon: "home",
    subCategories: [
      { id: "rent", name: "Rent / Mortgage" },
      { id: "electricity", name: "Electricity & Gas" },
      { id: "internet", name: "Internet & Phone" },
    ],
  },
  {
    id: "shopping",
    label: "Shopping",
    kind: "expense",
    badgeColor: "purple",
    barColorVar: "var(--palette-purple-500)",
    icon: "shopping-bag",
    subCategories: [],
  },
  {
    id: "health",
    label: "Health & Wellness",
    kind: "expense",
    badgeColor: "success",
    barColorVar: "var(--palette-success-500)",
    icon: "heart-pulse",
    subCategories: [],
  },
  {
    id: "entertainment",
    label: "Entertainment",
    kind: "expense",
    badgeColor: "pink",
    barColorVar: "var(--palette-pink-500)",
    icon: "film",
    subCategories: [],
  },
  {
    id: "subscriptions",
    label: "Subscriptions",
    kind: "expense",
    badgeColor: "blue-light",
    barColorVar: "var(--palette-blue-light-500)",
    icon: "repeat",
    subCategories: [],
  },
  {
    id: "other",
    label: "Other Expense",
    kind: "expense",
    badgeColor: "gray",
    barColorVar: "var(--palette-gray-light-500)",
    icon: "tag",
    subCategories: [],
  },
  {
    id: "salary",
    label: "Salary & Payroll",
    kind: "income",
    badgeColor: "success",
    barColorVar: "var(--palette-success-500)",
    icon: "briefcase",
    subCategories: [],
  },
  {
    id: "freelance",
    label: "Freelance & Side Income",
    kind: "income",
    badgeColor: "brand",
    barColorVar: "var(--palette-brand-500)",
    icon: "sparkles",
    subCategories: [],
  },
  {
    id: "investment-income",
    label: "Dividends & Returns",
    kind: "income",
    badgeColor: "indigo",
    barColorVar: "var(--palette-indigo-500)",
    icon: "trending-up",
    subCategories: [],
  },
  {
    id: "other-income",
    label: "Other Income",
    kind: "income",
    badgeColor: "blue-light",
    barColorVar: "var(--palette-blue-light-500)",
    icon: "dollar-sign",
    subCategories: [],
  },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  "Card",
  "Digital Wallet",
  "Cash",
  "Bank Transfer",
];
