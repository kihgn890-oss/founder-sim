import type {
  BankState,
  BusinessCard,
  CapitalAllocation,
  CompanyState,
  LedgerEntry,
  LoanProductId,
} from "./types.ts";

/**
 * VentureSim Bank. Three facilities, one total credit limit, a credit score
 * that reacts to behavior, and a full ledger. Interest compounds weekly:
 * term loan cheapest but auto-amortizes, credit line flexible, overdraft
 * is the expensive emergency the engine draws when cash goes negative.
 */
export interface LoanProduct {
  id: LoanProductId;
  name: string;
  tagline: string;
  weeklyRate: number;
  apr: string;
  maxShare: number; // share of total credit limit this facility may use
  features: string[];
  warning: string;
}

export const LOAN_PRODUCTS: LoanProduct[] = [
  {
    id: "term-loan",
    name: "Term Loan",
    tagline: "Fixed amount, fixed weekly payment, cheapest money.",
    weeklyRate: 0.0035,
    apr: "≈20% APR",
    maxShare: 0.75,
    features: ["Lowest rate: 0.35%/week", "Auto-payment every week (principal + interest)", "Best for equipment / first inventory"],
    warning: "The payment leaves whether you sold anything or not. Miss it and your score drops.",
  },
  {
    id: "credit-line",
    name: "Credit Line",
    tagline: "Borrow and repay whenever. Pay interest only on what you use.",
    weeklyRate: 0.005,
    apr: "≈30% APR",
    maxShare: 1,
    features: ["Flexible draw / repay any time in the Bank tab", "0.5%/week on the used balance only", "Best for stock orders before a big week"],
    warning: "Flexibility is how balances quietly become permanent. Interest compounds.",
  },
  {
    id: "overdraft",
    name: "Overdraft Protection",
    tagline: "Automatic emergency cover when cash goes negative.",
    weeklyRate: 0.009,
    apr: "≈60% APR",
    maxShare: 0.5,
    features: ["Draws automatically so payments don't bounce", "0.9%/week — the most expensive money here", "Repay it first, always"],
    warning: "Using overdraft means the business already spent money it didn't have.",
  },
];

export const productById = (id: LoanProductId): LoanProduct =>
  LOAN_PRODUCTS.find((p) => p.id === id) ?? LOAN_PRODUCTS[1];

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function totalDebt(bank: BankState): number {
  return round2(
    bank.facilities["term-loan"] + bank.facilities["credit-line"] + bank.facilities.overdraft,
  );
}

/** Weekly interest across facilities at their own rates. */
export function weeklyInterest(bank: BankState): number {
  return round2(
    LOAN_PRODUCTS.reduce((s, p) => s + bank.facilities[p.id] * p.weeklyRate, 0),
  );
}

/** Term-loan scheduled principal payment: balance / remaining weeks, min $25. */
export function termPayment(bank: BankState, weeksLeft: number): number {
  const bal = bank.facilities["term-loan"];
  if (bal <= 0) return 0;
  return round2(Math.min(bal, Math.max(25, bal / Math.max(weeksLeft, 1))));
}

export interface AmortRow {
  week: number;
  payment: number;
  interest: number;
  principal: number;
  balanceAfter: number;
}

/** Amortization preview for borrowing `amount` as a term loan over `weeks`. */
export function amortization(amount: number, weeks: number, weeklyRate = 0.0035): AmortRow[] {
  const rows: AmortRow[] = [];
  let balance = amount;
  const principalBase = weeks > 0 ? amount / weeks : amount;
  for (let w = 1; w <= weeks && balance > 0.004; w++) {
    const interest = round2(balance * weeklyRate);
    const principal = round2(Math.min(balance, Math.max(25, principalBase)));
    balance = round2(balance - principal);
    rows.push({ week: w, payment: round2(principal + interest), interest, principal, balanceAfter: balance });
  }
  return rows;
}

export function creditBand(score: number): { label: string; color: string; blurb: string } {
  if (score >= 740) return { label: "Excellent", color: "#10B981", blurb: "Banks compete for you. Limit increases unlocked." };
  if (score >= 670) return { label: "Good", color: "#10B981", blurb: "Healthy. Keep utilization under 30%." };
  if (score >= 580) return { label: "Fair", color: "#F59E0B", blurb: "Borrowing works, but every late week is remembered." };
  if (score >= 500) return { label: "Poor", color: "#F43F5E", blurb: "High utilization or missed payments. Repay before expanding." };
  return { label: "Critical", color: "#F43F5E", blurb: "One bad week from the wall. Cash is the only strategy." };
}

/** Credit limit scales with starting capital (base ≈ 70% of it, $250–$3,000)
 *  and grows/shrinks with score. $1,000 start -> ~$700 base limit. */
export function creditBaseFor(startingCash: number): number {
  return Math.round(Math.min(3000, Math.max(250, startingCash * 0.7)) / 10) * 10;
}
export function creditLimitFor(score: number, base = 700): number {
  if (score >= 740) return Math.round(base * 1.375);
  if (score >= 670) return Math.round(base * 1.125);
  if (score >= 580) return base;
  if (score >= 500) return Math.round(base * 0.875);
  return Math.round(base * 0.75);
}

let ledgerSeq = 0;
export function ledgerEntry(
  partial: Omit<LedgerEntry, "id">,
): LedgerEntry {
  ledgerSeq += 1;
  return { ...partial, id: `le-${Date.now()}-${ledgerSeq}` };
}

export function freshBank(startingCash: number, savingsBalance: number): BankState {
  return {
    facilities: { "term-loan": 0, "credit-line": 0, overdraft: 0 },
    creditScore: 650,
    creditLimit: creditBaseFor(startingCash),
    creditBase: creditBaseFor(startingCash),
    savingsBalance,
    equipmentValue: 0,
    totalInterestPaid: 0,
    totalBorrowed: 0,
    totalRepaid: 0,
    missedPayments: 0,
    ledger: [
      ledgerEntry({
        week: 0,
        label: "Card loaded — starting capital",
        detail: "Fake money, real decisions. This is your runway.",
        amount: startingCash,
        cashAfter: startingCash,
        debtAfter: 0,
        kind: "opening",
      }),
    ],
  };
}

export interface BankActionResult {
  state: CompanyState;
  error?: string;
  message?: string;
}

/**
 * Instant bank action from the Bank tab (between weeks). Borrowing adds cash
 * and debt; repaying does the reverse. Score reacts: responsible repayment
 * up, maxing utilization down.
 */
export function applyBankAction(
  state: CompanyState,
  action: { type: "borrow" | "repay"; product: LoanProductId; amount: number },
): BankActionResult {
  if (state.isBankrupt || state.week > state.maxWeeks) {
    return { state, error: "Season is over. The bank has closed this account." };
  }
  const bank: BankState = {
    ...state.bank,
    facilities: { ...state.bank.facilities },
    ledger: [...state.bank.ledger],
  };
  const product = productById(action.product);
  const amount = round2(Math.max(0, action.amount));
  if (amount <= 0) return { state, error: "Enter an amount above $0." };

  if (action.type === "borrow") {
    if (action.product === "overdraft") {
      return { state, error: "Overdraft can't be drawn manually — it only covers negative cash, at a painful rate." };
    }
    const facilityCap = bank.creditLimit * product.maxShare;
    const headroom = Math.min(
      bank.creditLimit - totalDebt(bank),
      facilityCap - bank.facilities[action.product],
    );
    if (amount > headroom) {
      return {
        state,
        error: `Only $${Math.max(0, Math.floor(headroom))} available on ${product.name} (limit $${bank.creditLimit}, facility cap ${Math.round(product.maxShare * 100)}%).`,
      };
    }
    bank.facilities[action.product] = round2(bank.facilities[action.product] + amount);
    bank.totalBorrowed = round2(bank.totalBorrowed + amount);
    const cash = round2(state.cash + amount);
    const utilization = totalDebt(bank) / bank.creditLimit;
    if (utilization > 0.8) bank.creditScore = clamp(bank.creditScore - 12, 300, 850);
    else if (utilization > 0.5) bank.creditScore = clamp(bank.creditScore - 5, 300, 850);
    bank.creditLimit = Math.max(totalDebt(bank), creditLimitFor(bank.creditScore, bank.creditBase ?? 700));
    bank.ledger.push(
      ledgerEntry({
        week: state.week,
        label: `Borrowed — ${product.name}`,
        detail: `${product.apr} · interest $${(amount * product.weeklyRate).toFixed(2)}/week on this draw`,
        amount,
        cashAfter: cash,
        debtAfter: totalDebt(bank),
        kind: "borrow",
      }),
    );
    return {
      state: { ...state, cash, debt: totalDebt(bank), maxDebt: bank.creditLimit, bank },
      message: `Borrowed $${amount} on ${product.name}. Interest clock is running.`,
    };
  }

  // repay
  const owed = bank.facilities[action.product];
  if (owed <= 0) return { state, error: `No balance on ${product.name} to repay.` };
  const pay = Math.min(amount, owed, state.cash);
  if (pay <= 0) return { state, error: "No cash available to repay with." };
  bank.facilities[action.product] = round2(owed - pay);
  bank.totalRepaid = round2(bank.totalRepaid + pay);
  const cash = round2(state.cash - pay);
  // Responsible repayment builds score; clearing a facility builds more.
  bank.creditScore = clamp(
    bank.creditScore + (bank.facilities[action.product] === 0 ? 14 : 6),
    300, 850,
  );
  bank.creditLimit = Math.max(totalDebt(bank), creditLimitFor(bank.creditScore, bank.creditBase ?? 700));
  bank.ledger.push(
    ledgerEntry({
      week: state.week,
      label: `Repaid — ${product.name}`,
      detail: bank.facilities[action.product] === 0 ? "Facility cleared. Credit score up." : "Balance down, interest down.",
      amount: -pay,
      cashAfter: cash,
      debtAfter: totalDebt(bank),
      kind: "repay",
    }),
  );
  return {
    state: { ...state, cash, debt: totalDebt(bank), maxDebt: bank.creditLimit, bank },
    message: `Repaid $${pay} on ${product.name}.`,
  };
}

/** Deterministic fake card number tail from company name. */
export function cardLast4(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return String(1000 + (h % 9000));
}

export const DEFAULT_ALLOCATION: CapitalAllocation = {
  inventoryPct: 25,
  marketingPct: 10,
  equipmentPct: 10,
  savingsPct: 20,
};

export function allocationDollars(allocation: CapitalAllocation, startingCash: number) {
  const inventory = round2((startingCash * allocation.inventoryPct) / 100);
  const marketing = round2((startingCash * allocation.marketingPct) / 100);
  const equipment = round2((startingCash * allocation.equipmentPct) / 100);
  const savings = round2((startingCash * allocation.savingsPct) / 100);
  const operating = round2(startingCash - inventory - marketing - equipment - savings);
  return { inventory, marketing, equipment, savings, operating };
}

export type { BusinessCard };
