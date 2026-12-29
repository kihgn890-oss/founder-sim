export type MarketingChannel = "organic" | "social" | "school" | "ads";
export type Difficulty = "easy" | "normal" | "hard";
export type Scenario = "normal" | "recession" | "viral" | "supplier-shock";

/** Real unit-cost stack. Derived by the engine — never user-selectable. */
export interface CostBreakdown {
  materials: number;
  labor: number;
  packaging: number;
  fees: number;
  total: number;
}

export interface WeekResult {
  week: number;
  price: number;
  demand: number;
  unitsSold: number;
  stockouts: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  marginPct: number;
  stockOrder: number;
  stockCost: number;
  wasteUnits: number;
  wasteCost: number;
  marketingSpend: number;
  marketingChannel: MarketingChannel;
  fixedCosts: number;
  preTaxProfit: number;
  taxPaid: number;
  returnsCost?: number;
  feesCost?: number;
  interestPaid: number;
  borrowed: number;
  repaid: number;
  netProfit: number;
  cashAfter: number;
  debtAfter: number;
  inventoryAfter: number;
  newCustomers: number;
  repeatCustomers: number;
  rating: number;
  competitorPrice: number;
  breakEvenUnits: number | null;
  eventTitle: string;
  eventDescription: string;
  lesson: string;
}

export interface CompanyState {
  name: string;
  product: string;
  targetCustomer: string;
  channel: string;
  idea: string;
  location: string;
  bannerUrl: string;
  imageKeyword: string;
  initialFeedback: string;
  week: number; // next week to play, 1..12; 13 = season over
  maxWeeks: number;
  cash: number;
  startingCash: number;
  debt: number;
  maxDebt: number;
  weeklyInterestRate: number; // 0.005 = 0.5%/week, compounds
  isBankrupt: boolean;
  price: number; // current / reference price
  basePrice: number; // realistic market price for this product
  competitorPrice: number; // what rivals charge; reacts to your pricing
  unitCost: number; // derived from costBreakdown, read-only
  costBreakdown: CostBreakdown;
  cityId: string;
  difficulty: Difficulty;
  scenario: Scenario;
  fixedCostWeekly: number;
  taxRate: number; // effective rate on positive profit, 0.10..0.25
  wasteRate: number; // share of unsold units that expire / capacity lost, 0..1
  inventory: number;
  customersTotal: number;
  rating: number; // 1..5
  baseDemand: number; // realistic weekly buyers for a new solo business, 15..120
  marketCap: number; // hard ceiling: total reachable buyers per week
  elasticity: number; // price elasticity of demand, 1.1..2.2
  history: WeekResult[];
  aiPowered: boolean;
  categoryKey: string;
  setupChoices: SetupChoice[];
  card: BusinessCard;
  allocation: CapitalAllocation;
  bank: BankState;
  /** Demand boost from prepaid marketing allocation; decays weekly. */
  brandBoost: number;
  /** "Build it your way": max units producible/sourcable per week. */
  supplyCapacity?: number;
  /** Days between ordering/making and being able to sell. */
  leadTimeDays?: number;
  customInput?: CustomBusinessInput;
  customAnalysis?: CustomAnalysis;
}

/* ---------- Build it your way (custom business) ---------- */

/** Free-form description the user types themselves. No numbers are trusted
 *  as economics — priceGuess is only a guess the AI checks against market. */
export interface CustomBusinessInput {
  sell: string; // what they sell
  buyers: string; // who buys it
  whereHow: string; // where / how they sell
  priceGuess?: number; // optional, USD — a guess, not the market price
  sourcing: string; // how they make / source it
  hoursPerWeek: number; // time they can spend
  startingSituation: string; // audience, equipment, experience, constraints
}

export interface ReasoningLine {
  label: string;
  value: string;
  why: string;
}

/** AI/heuristic calculation from the user's own description, with the
 *  assumptions shown transparently. Unit cost stays locked/derived. */
export interface CustomAnalysis {
  demandWeekly: number;
  marketCap: number;
  supplyCapacity: number;
  leadTimeDays: number;
  marketPrice: number;
  elasticity: number;
  fixedWeeklyCost: number;
  taxRate: number;
  wasteRate: number;
  risks: string[];
  reasoning: ReasoningLine[];
  feedback: string;
  aiPowered: boolean;
}

export interface WeeklyDecision {
  price: number;
  stockOrder: number;
  marketingSpend: number;
  marketingChannel: MarketingChannel;
  borrowAmount?: number;
  repayAmount?: number;
}

export interface MarketEvent {
  title: string;
  description: string;
  demandModifier: number; // 0.7 .. 1.4
}

/* ---------- Setup: branching choices, card, allocation ---------- */

/** One answered branching question, e.g. dropshipping -> platform: Shopify. */
export interface SetupChoice {
  questionId: string;
  question: string;
  optionId: string;
  optionLabel: string;
  detail: string;
}

export type CardStyleId = "obsidian" | "emerald" | "royal" | "sunset" | "arctic" | "crimson";
export type CardIconId = "rocket" | "crown" | "zap" | "gem" | "flame" | "leaf";

export interface BusinessCard {
  holderName: string;
  style: CardStyleId;
  icon: CardIconId;
  last4: string;
  network: "VenturePay";
  /** Fake money loaded on the card at launch (= starting capital). */
  loadedAmount: number;
}

/** How the player splits starting capital before Week 1 (percent, sum <= 100). */
export interface CapitalAllocation {
  inventoryPct: number;
  marketingPct: number;
  equipmentPct: number;
  savingsPct: number;
  // remainder = operating cash
}

/* ---------- Bank ---------- */

export type LoanProductId = "credit-line" | "term-loan" | "overdraft";

export interface LedgerEntry {
  id: string;
  week: number; // 0 = setup / before Week 1
  label: string;
  detail?: string;
  amount: number; // + into cash, - out of cash
  cashAfter: number;
  debtAfter: number;
  kind: "opening" | "allocation" | "revenue" | "stock" | "marketing" | "fixed" | "tax" | "interest" | "borrow" | "repay" | "savings-interest" | "overdraft";
}

export interface BankState {
  /** Balances per facility; total debt = sum. */
  facilities: Record<LoanProductId, number>;
  creditScore: number; // 300..850
  creditLimit: number; // total across facilities
  /** Base limit scaled to starting capital (score moves it ±). */
  creditBase?: number;
  savingsBalance: number; // earmarked reserve inside cash, earns interest
  equipmentValue: number;
  totalInterestPaid: number;
  totalBorrowed: number;
  totalRepaid: number;
  missedPayments: number;
  ledger: LedgerEntry[];
}
