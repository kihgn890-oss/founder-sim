import {
  creditLimitFor,
  freshBank,
  ledgerEntry,
  termPayment,
  totalDebt,
  weeklyInterest,
} from "./bank.ts";
import type {
  BankState,
  CompanyState,
  MarketEvent,
  MarketingChannel,
  WeekResult,
  WeeklyDecision,
} from "./types.ts";

/**
 * Realistic engine. The old version let you crank price AND quantity and
 * print money. Reality checks now built in:
 * - Hard market cap: only so many reachable buyers exist per week.
 * - Strong price elasticity (1.1–2.2) + competitor switching: raise price
 *   far above rivals and demand collapses faster than revenue grows.
 * - Unsold production is waste: perishables/services expire, durables tie
 *   up cash and partly spoil. Making 3x demand burns money.
 * - Marketing saturates: each extra dollar buys fewer customers than the last.
 * - Taxes on profit, 0.5%/week compound interest on debt, bankruptcy when
 *   cash + remaining credit run out.
 */

const CHANNEL: Record<
  MarketingChannel,
  { maxLift: number; saturation: number }
> = {
  // maxLift = ceiling on demand multiplier from this channel alone.
  // saturation = spend where you have bought ~63% of that lift.
  organic: { maxLift: 0.16, saturation: 22 },
  social: { maxLift: 0.36, saturation: 85 },
  school: { maxLift: 0.46, saturation: 72 },
  ads: { maxLift: 0.58, saturation: 170 },
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));

/** Deterministic 0.92–1.08 noise so the same idea + decisions replay the same. */
function seededNoise(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 0.88 + ((h >>> 0) % 1000) / 1000 * 0.2;
}

export function breakEvenUnits(
  price: number,
  unitCost: number,
  fixedCosts: number,
  marketingSpend: number,
): number | null {
  const marginPerUnit = price - unitCost;
  if (marginPerUnit <= 0) return null;
  return Math.ceil((fixedCosts + marketingSpend) / marginPerUnit);
}

/**
 * Expected demand before event/noise — shown live in the UI so players see
 * that raising price shrinks the buyer pool before they commit.
 */
export function estimateDemand(
  state: CompanyState,
  price: number,
  marketingSpend: number,
  channel: MarketingChannel,
): number {
  const elasticity = clamp(state.elasticity, 1.1, 2.2);
  // Price elasticity vs the competitor's price, not your own reference.
  const priceFactor = Math.pow(state.competitorPrice / Math.max(price, 0.01), elasticity);
  // Extra switching penalty once you price above rivals: customers compare.
  const over = price / state.competitorPrice - 1;
  const competitorFactor = over > 0 ? 1 / (1 + over * 1.45) : 1;
  const ch = CHANNEL[channel];
  const marketingLift =
    1 + ch.maxLift * (1 - Math.exp(-Math.max(marketingSpend, 0) / ch.saturation));
  const ratingFactor = 0.8 + (state.rating / 5) * 0.22; // 5★=1.10, 1★=0.90
  // Repeat buyers are part of the market, not extra people on top of it.
  const repeatShare = Math.min(0.2, (state.customersTotal * 0.08) / Math.max(state.baseDemand, 1));
  const raw =
    state.baseDemand *
    priceFactor *
    competitorFactor *
    marketingLift *
    ratingFactor *
    (1 + repeatShare * 0.5) *
    (1 + (state.brandBoost ?? 0));
  return Math.round(clamp(raw, 0, state.marketCap));
}

export function simulateWeek(
  state: CompanyState,
  decision: WeeklyDecision,
  event: MarketEvent,
): { state: CompanyState; result: WeekResult } {
  const price = clamp(decision.price, 0.5, 10000);
  const marketingSpend = clamp(decision.marketingSpend, 0, 100000);

  // --- Bank first: facilities, interest per product, term auto-payment ---
  const bank: BankState = state.bank
    ? { ...state.bank, facilities: { ...state.bank.facilities }, ledger: [...state.bank.ledger] }
    : { ...freshBank(state.startingCash, 0), facilities: { "term-loan": 0, "credit-line": state.debt, overdraft: 0 } };
  const maxDebt = bank.creditLimit;
  const borrowed = clamp(decision.borrowAmount ?? 0, 0, Math.max(0, maxDebt - totalDebt(bank)));
  bank.facilities["credit-line"] = round2(bank.facilities["credit-line"] + borrowed);
  bank.totalBorrowed = round2(bank.totalBorrowed + borrowed);
  let cashNow = round2(state.cash + borrowed);
  // Weekly decision repay hits most expensive money first: overdraft, line, term.
  let repayLeft = clamp(decision.repayAmount ?? 0, 0, Math.min(totalDebt(bank), cashNow));
  const repaid = round2(repayLeft);
  for (const id of ["overdraft", "credit-line", "term-loan"] as const) {
    const pay = Math.min(bank.facilities[id], repayLeft);
    bank.facilities[id] = round2(bank.facilities[id] - pay);
    repayLeft = round2(repayLeft - pay);
  }
  bank.totalRepaid = round2(bank.totalRepaid + repaid);
  cashNow = round2(cashNow - repaid);
  // Term loan scheduled principal: leaves whether you sold anything or not.
  const weeksLeft = Math.max(1, state.maxWeeks - state.week + 1);
  const scheduled = termPayment(bank, weeksLeft);
  const termPaid = Math.min(scheduled, cashNow + Math.max(0, maxDebt - totalDebt(bank)));
  const missedTerm = scheduled > 0 && termPaid < scheduled - 0.01;
  if (termPaid > 0) {
    bank.facilities["term-loan"] = round2(bank.facilities["term-loan"] - termPaid);
    bank.totalRepaid = round2(bank.totalRepaid + termPaid);
    cashNow = round2(cashNow - termPaid);
    if (cashNow < 0) {
      const draw = Math.min(-cashNow, Math.max(0, maxDebt - totalDebt(bank)));
      bank.facilities.overdraft = round2(bank.facilities.overdraft + draw);
      cashNow = round2(cashNow + draw);
    }
  }
  if (missedTerm) bank.missedPayments += 1;
  const interestPaid = weeklyInterest(bank);
  // Interest compounds into the facility that generated it.
  bank.facilities["term-loan"] = round2(bank.facilities["term-loan"] * 1.0035);
  bank.facilities["credit-line"] = round2(bank.facilities["credit-line"] * 1.005);
  bank.facilities.overdraft = round2(bank.facilities.overdraft * 1.009);
  bank.totalInterestPaid = round2(bank.totalInterestPaid + interestPaid);
  let debt = totalDebt(bank);
  const cashStart = cashNow;

  // Suppliers are paid up front: you cannot order stock you cannot fund
  // with cash on hand plus remaining credit.
  const fundable = cashStart + Math.max(0, maxDebt - debt);
  const maxAffordableUnits =
    state.unitCost > 0 ? Math.floor(Math.max(fundable, 0) / state.unitCost) : 100000;
  // Supply side: you cannot produce/source more than your capacity
  // (your hours × production rate from Build-it-your-way analysis).
  const capacityCap = state.supplyCapacity && state.supplyCapacity > 0
    ? state.supplyCapacity
    : Number.POSITIVE_INFINITY;
  const stockOrder = clamp(
    Math.floor(decision.stockOrder),
    0,
    Math.min(maxAffordableUnits, capacityCap),
  );

  // --- Demand: capped market, elastic price, saturating marketing ---
  const expected = estimateDemand(state, price, marketingSpend, decision.marketingChannel);
  const demand = Math.round(
    Math.min(
      capacityCap,
      clamp(
        expected *
          clamp(event.demandModifier, 0.6, 1.45) *
          seededNoise(`${state.name}-${state.week}-${price}`),
        0,
        state.marketCap,
      ),
    ),
  );

  const stockAvailable = state.inventory + stockOrder;
  const unitsSold = Math.min(demand, stockAvailable);
  const stockouts = demand - unitsSold;
  const unsold = stockAvailable - unitsSold;
  // Unsold production wastes: food/service capacity is gone, durables spoil
  // or go stale. Only the surviving share stays as inventory.
  const wasteUnits = Math.round(unsold * clamp(state.wasteRate ?? 0.7, 0, 1));
  const inventoryAfter = unsold - wasteUnits;
  const wasteCost = round2(wasteUnits * state.unitCost);

  const revenue = round2(unitsSold * price);
  const returnsCost = round2(revenue * 0.05); // refunds/returns/churn chargebacks
  const feesCost = round2(revenue * 0.035 + (unitsSold > 0 ? 4 : 0)); // platform/payment/support fees
  const fixedEffective = round2(state.fixedCostWeekly * (1 + (state.week - 1) * 0.01) * (state.week % 4 === 0 ? 1.08 : 1));
  const cogs = round2(unitsSold * state.unitCost + wasteCost + returnsCost + feesCost);
  const grossProfit = round2(revenue - cogs);
  const marginPct = revenue > 0 ? round2((grossProfit / revenue) * 100) : 0;
  const stockCost = round2(stockOrder * state.unitCost);
  const preTaxProfit = round2(
    grossProfit - marketingSpend - fixedEffective - interestPaid,
  );
  const taxPaid = preTaxProfit > 0 ? round2(preTaxProfit * clamp(state.taxRate, 0.1, 0.25)) : 0;
  const netProfit = round2(preTaxProfit - taxPaid);

  let cashAfter = round2(
    cashStart + revenue - returnsCost - feesCost - stockCost - marketingSpend - fixedEffective - taxPaid,
  );
  // Overdraft: negative cash automatically draws the credit line. If cash +
  // remaining credit cannot cover it, the business is bankrupt.
  let isBankrupt = false;
  let overdraftDrawn = 0;
  if (cashAfter < 0) {
    overdraftDrawn = Math.min(-cashAfter, Math.max(0, maxDebt - debt));
    bank.facilities.overdraft = round2(bank.facilities.overdraft + overdraftDrawn);
    debt = totalDebt(bank);
    cashAfter = round2(cashAfter + overdraftDrawn);
    if (cashAfter < 0) isBankrupt = true;
  }
  if (cashAfter + Math.max(0, maxDebt - debt) <= 0) isBankrupt = true;

  // Competitors react: price far above them and they undercut harder;
  // start a price war and they match you down, erasing your edge.
  let competitorPrice = state.competitorPrice;
  if (price > competitorPrice * 1.1) competitorPrice *= 0.95;
  else if (price < competitorPrice * 0.9) competitorPrice *= 0.97;
  competitorPrice = round2(
    clamp(competitorPrice, state.basePrice * 0.68, state.basePrice * 1.1),
  );

  const repeatCustomers = Math.min(
    unitsSold,
    Math.round(Math.min(state.customersTotal * 0.08, demand * 0.22) * (state.rating / 5)) // churn: most buyers do not return,
  );
  const newCustomers = Math.max(0, unitsSold - repeatCustomers);

  let rating = state.rating;
  if (stockouts > 0) rating -= Math.min(0.55, stockouts / Math.max(demand, 1));
  if (price > state.competitorPrice * 1.3) rating -= 0.2; // gouging is remembered
  if (wasteUnits > unitsSold && unitsSold > 0) rating -= 0.05;
  if (stockouts === 0 && unitsSold > 0) rating += 0.03;
  rating = round2(clamp(rating, 1, 5));

  // Savings reserve earns 0.15%/week; equipment/brand boosts decay.
  const savingsInterest = bank.savingsBalance > 0 ? round2(bank.savingsBalance * 0.0015) : 0;
  if (savingsInterest > 0) {
    bank.savingsBalance = round2(bank.savingsBalance + savingsInterest);
    cashAfter = round2(cashAfter + savingsInterest);
  }
  // Credit score reacts to behavior.
  const utilization = maxDebt > 0 ? debt / maxDebt : 0;
  let scoreDelta = 0;
  if (missedTerm) scoreDelta -= 35;
  if (overdraftDrawn > 0) scoreDelta -= 20;
  if (utilization > 0.8) scoreDelta -= 10;
  else if (utilization > 0.5) scoreDelta -= 4;
  else if (debt > 0 && netProfit > 0) scoreDelta += 4;
  if (debt === 0 && netProfit > 0) scoreDelta += 6;
  if (isBankrupt) scoreDelta -= 120;
  bank.creditScore = clamp(bank.creditScore + scoreDelta, 300, 850);
  bank.creditLimit = Math.max(debt, creditLimitFor(bank.creditScore, bank.creditBase ?? 700));

  const result: WeekResult = {
    week: state.week,
    price,
    demand,
    unitsSold,
    stockouts,
    revenue,
    cogs,
    grossProfit,
    marginPct,
    stockOrder,
    stockCost,
    wasteUnits,
    wasteCost,
    marketingSpend,
    marketingChannel: decision.marketingChannel,
    fixedCosts: fixedEffective,
    returnsCost,
    feesCost,
    preTaxProfit,
    taxPaid,
    interestPaid,
    borrowed: round2(borrowed),
    repaid: round2(repaid),
    netProfit,
    cashAfter,
    debtAfter: debt,
    inventoryAfter,
    newCustomers,
    repeatCustomers,
    rating,
    competitorPrice,
    breakEvenUnits: breakEvenUnits(price, state.unitCost, state.fixedCostWeekly, marketingSpend),
    eventTitle: event.title,
    eventDescription: event.description,
    lesson: lessonFor(state, {
      price, demand, unitsSold, stockouts, wasteUnits, wasteCost,
      netProfit, cashAfter, marketingSpend, revenue, taxPaid, interestPaid, debt,
    }),
  };

  // Ledger: every cash movement this week, bank-statement style.
  const wk = state.week;
  const push = (label: string, amount: number, kind: BankState["ledger"][number]["kind"], detail?: string) => {
    if (Math.abs(amount) < 0.005 && kind !== "interest") return;
    bank.ledger.push(ledgerEntry({ week: wk, label, detail, amount: round2(amount), cashAfter, debtAfter: debt, kind }));
  };
  push("Sales revenue", revenue, "revenue", `${unitsSold} sold at $${price.toFixed(2)}`);
  push("Stock order (paid up front)", -stockCost, "stock", `${stockOrder} units`);
  push("Marketing", -marketingSpend, "marketing", decision.marketingChannel);
  push("Fixed costs", -fixedEffective, "fixed", "rent, tools, permits");
  push("Tax on profit", -taxPaid, "tax");
  if (borrowed > 0) push("Borrowed — Credit Line", borrowed, "borrow");
  if (repaid > 0) push("Loan repayment", -repaid, "repay");
  if (termPaid > 0) push("Term loan payment (scheduled)", -termPaid, "repay", missedTerm ? "PARTIAL — missed payment recorded" : "principal, auto-paid");
  if (interestPaid > 0) push("Interest charged", 0, "interest", `$${interestPaid.toFixed(2)} compounded into loan balances`);
  if (overdraftDrawn > 0) push("Overdraft cover", overdraftDrawn, "overdraft", "cash went negative — expensive money");
  if (savingsInterest > 0) push("Savings interest", savingsInterest, "savings-interest", "0.15%/week on reserve");

  return {
    result,
    state: {
      ...state,
      week: state.week + 1,
      cash: cashAfter,
      debt,
      maxDebt: bank.creditLimit,
      bank,
      brandBoost: round2((state.brandBoost ?? 0) * 0.45),
      isBankrupt,
      inventory: inventoryAfter,
      customersTotal: state.customersTotal + newCustomers,
      rating,
      competitorPrice,
      history: [...state.history, result],
    },
  };
}

function lessonFor(
  state: CompanyState,
  r: {
    price: number; demand: number; unitsSold: number; stockouts: number;
    wasteUnits: number; wasteCost: number; netProfit: number; cashAfter: number;
    marketingSpend: number; revenue: number; taxPaid: number; interestPaid: number; debt: number;
  },
): string {
  if (r.price <= state.unitCost)
    return "Margin: your price is at or below cost, so every sale loses money — volume cannot fix that.";
  if (r.wasteCost > Math.max(r.revenue * 0.25, 20))
    return `Waste: ${r.wasteUnits} unsold units cost you $${r.wasteCost.toFixed(0)}. Producing more than demand is just buying trash.`;
  if (r.price > state.competitorPrice * 1.4 && r.demand < state.baseDemand * 0.5)
    return `Elasticity: at $${r.price.toFixed(2)} vs rivals at $${state.competitorPrice.toFixed(2)}, most buyers walked away. Higher price, smaller market.`;
  if (r.stockouts > 0)
    return `Stockouts: ${r.stockouts} buyers wanted to pay but you had nothing to sell — lost sales never come back.`;
  if (r.interestPaid > 0 && r.netProfit < 0)
    return `Debt: interest took $${r.interestPaid.toFixed(2)} this week and compounds at 0.5%/week. Borrowed money rents your future profit.`;
  if (r.marketingSpend > 0 && r.revenue < r.marketingSpend * 2)
    return "Marketing saturation: extra spend buys fewer and fewer customers. Ads only work if a buyer is worth more than they cost.";
  if (r.taxPaid > 0 && r.netProfit > 0)
    return `Taxes: profit is real, so the tax bill is too — $${r.taxPaid.toFixed(2)} this week at ${(state.taxRate * 100).toFixed(0)}%. Price for after-tax profit.`;
  if (r.netProfit > 0 && r.cashAfter < state.cash)
    return "Cash vs profit: profit up, cash down — unsold stock and upfront costs eat cash before sales refill it.";
  if (r.netProfit < 0)
    return "Break-even: you sold below the number needed to cover fixed costs, marketing, and waste.";
  return "Repeat customers are the cheapest growth: happy buyers return without new ad spend.";
}

export const FALLBACK_EVENTS: MarketEvent[] = [
  { title: "Quiet week", description: "Nothing unusual. Your numbers are just your decisions.", demandModifier: 1 },
  { title: "Local festival", description: "A crowd of your exact customers in one place. Demand jumps.", demandModifier: 1.3 },
  { title: "Supplier delay", description: "Deliveries run late and word spreads that stock is tight.", demandModifier: 0.9 },
  { title: "A post takes off", description: "Someone shared your product and strangers are curious.", demandModifier: 1.25 },
  { title: "Competitor sale", description: "A rival drops prices this week. Some buyers switch.", demandModifier: 0.8 },
  { title: "Rainy week", description: "Bad weather keeps people home. Foot traffic falls.", demandModifier: 0.85 },
  { title: "Payday week", description: "People just got paid and feel like spending.", demandModifier: 1.12 },
  { title: "Exam week", description: "Everyone is studying, nobody is shopping.", demandModifier: 0.78 },
  { title: "Cost squeeze", description: "Everyone feels poorer this week and cuts impulse buys.", demandModifier: 0.88 },
];

export function fallbackEvent(week: number): MarketEvent {
  return FALLBACK_EVENTS[(week * 3 + 1) % FALLBACK_EVENTS.length];
}
