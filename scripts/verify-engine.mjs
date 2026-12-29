import { simulateWeek, fallbackEvent, estimateDemand } from "../src/lib/engine.ts";

function mkState(o) {
  return {
    name: o.name, product: "x", targetCustomer: "x", channel: "x", idea: "x",
    location: "Mexico City", bannerUrl: "", imageKeyword: "", initialFeedback: "",
    week: 1, maxWeeks: 12, cash: 1000, startingCash: 1000, debt: 0, maxDebt: 700,
    weeklyInterestRate: 0.005, isBankrupt: false,
    price: o.basePrice, basePrice: o.basePrice, competitorPrice: o.basePrice,
    unitCost: o.unitCost, costBreakdown: {materials:o.unitCost*0.5,labor:o.unitCost*0.3,packaging:o.unitCost*0.1,fees:o.unitCost*0.1,total:o.unitCost}, cityId:"mexico-city", difficulty:"normal", scenario:"normal", fixedCostWeekly: o.fixed, taxRate: o.tax,
    wasteRate: o.waste, inventory: 0, customersTotal: 0, rating: 4.2,
    baseDemand: o.demand, marketCap: Math.round(o.demand * 2.2),
    elasticity: o.elast, history: [], aiPowered: false,
  };
}
const PRESETS = [
  { name: "Stickers", basePrice: 6, unitCost: 2.4, fixed: 45, tax: 0.15, waste: 0.5, demand: 45, elast: 1.9 },
  { name: "CarWash", basePrice: 25, unitCost: 9, fixed: 120, tax: 0.18, waste: 1, demand: 40, elast: 1.4 },
  { name: "Bakery", basePrice: 8, unitCost: 3.6, fixed: 90, tax: 0.15, waste: 1, demand: 60, elast: 1.3 },
  { name: "Tutoring", basePrice: 30, unitCost: 5, fixed: 40, tax: 0.15, waste: 1, demand: 20, elast: 1.1 },
  { name: "Resale", basePrice: 95, unitCost: 62, fixed: 60, tax: 0.2, waste: 0.4, demand: 18, elast: 1.6 },
  { name: "Coffee", basePrice: 5.5, unitCost: 2.2, fixed: 160, tax: 0.18, waste: 0.9, demand: 90, elast: 1.2 },
];

function run(preset, decide) {
  let s = mkState(preset);
  for (let w = 1; w <= 12 && !s.isBankrupt; w++) {
    const d = decide(s, w);
    s = simulateWeek(s, d, fallbackEvent(w)).state;
  }
  const profit = s.history.reduce((a, r) => a + r.netProfit, 0);
  return { finalCash: s.cash, debt: s.debt, netWorth: s.cash - s.debt, profit, bankrupt: s.isBankrupt, weeks: s.history.length };
}

// The exploit: max price slider (2.5x) + max batch (3x demand) + max marketing
const exploit = (s) => ({
  price: s.basePrice * 2.5, stockOrder: s.baseDemand * 3,
  marketingSpend: 300, marketingChannel: "ads",
});
// Sensible: market price, batch ~= expected demand, modest marketing
const sensible = (s) => {
  const price = s.basePrice;
  const exp = estimateDemand(s, price, 50, "social");
  return {
    price, stockOrder: Math.max(0, exp - s.inventory),
    marketingSpend: 50, marketingChannel: "social",
  };
};
// Slight premium + matched batch
const premium = (s) => {
  const price = s.basePrice * 1.15;
  const exp = estimateDemand(s, price, 50, "social");
  return { price, stockOrder: Math.max(0, exp - s.inventory), marketingSpend: 50, marketingChannel: "social" };
};

console.log("preset      strategy   finalCash  debt   netWorth  profit12w  bankrupt");
for (const p of PRESETS) {
  for (const [label, fn] of [["EXPLOIT", exploit], ["sensible", sensible], ["premium", premium]]) {
    const r = run(p, fn);
    console.log(
      p.name.padEnd(11), label.padEnd(10),
      String(Math.round(r.finalCash)).padStart(8),
      String(Math.round(r.debt)).padStart(6),
      String(Math.round(r.netWorth)).padStart(9),
      String(Math.round(r.profit)).padStart(9),
      r.bankrupt ? `YES wk${r.weeks}` : "no",
    );
  }
}

// Monte Carlo: 2000 random strategies on stickers + car wash
let seed = 42;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (const p of [PRESETS[0], PRESETS[1]]) {
  let best = null, profitable = 0, bankrupt = 0, sumNW = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const priceMult = 0.5 + rnd() * 2.2;         // 0.5x .. 2.7x
    const batchMult = rnd() * 3.5;               // 0 .. 3.5x demand
    const mkt = Math.floor(rnd() * 320);
    const r = run(p, (s) => ({
      price: s.basePrice * priceMult, stockOrder: Math.round(s.baseDemand * batchMult),
      marketingSpend: mkt, marketingChannel: "ads",
    }));
    sumNW += r.netWorth;
    if (r.netWorth > 3000) profitable++;
    if (r.bankrupt) bankrupt++;
    if (!best || r.netWorth > best.netWorth) best = { ...r, priceMult, batchMult, mkt };
  }
  console.log(`\nMonte Carlo ${p.name} N=${N}: avg net worth $${Math.round(sumNW / N)} (start $1000), profitable ${(profitable / N * 100).toFixed(1)}%, bankrupt ${(bankrupt / N * 100).toFixed(1)}%`);
  console.log(`  best: net worth $${Math.round(best.netWorth)} at price ${best.priceMult.toFixed(2)}x, batch ${best.batchMult.toFixed(2)}x demand, marketing $${best.mkt}/wk`);
}

// Price sweep: revenue at batch=demand, no marketing (stickers)
console.log("\nPrice sweep (stickers, batch=expected demand, $0 marketing):");
for (const m of [0.6, 0.8, 1.0, 1.2, 1.5, 2.0, 2.5]) {
  const s = mkState(PRESETS[0]);
  const price = s.basePrice * m;
  const exp = estimateDemand(s, price, 0, "organic");
  const { result } = simulateWeek(s, { price, stockOrder: exp, marketingSpend: 0, marketingChannel: "organic" }, { title: "t", description: "t", demandModifier: 1 });
  console.log(`  ${m.toFixed(1)}x price $${price.toFixed(2)}: demand ${result.demand}, sold ${result.unitsSold}, revenue $${result.revenue}, net $${result.netProfit}`);
}
