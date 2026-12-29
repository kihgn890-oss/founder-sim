import { bannerFor } from "./images";
import type { CostBreakdown, Difficulty, Scenario } from "./types";
import type { CombinedEffects } from "./branching";

/**
 * Shared economics: used by BOTH the landing live-preview (client) and the
 * init-company route (server), so what you see while typing is what you get.
 *
 * Unit cost is NEVER user-selectable. It is derived from the category's real
 * cost structure — materials, labor time, packaging/delivery, payment fees —
 * scaled by the city's labor costs, and clamped to an honest band of price.
 */

export interface CityProfile {
  id: string;
  label: string;
  country: string;
  /** Rent + overhead multiplier vs baseline (1.0). */
  rentFactor: number;
  /** Reachable weekly demand multiplier (population / foot traffic). */
  demandFactor: number;
  /** Labor cost multiplier — feeds the labor slice of unit cost. */
  laborFactor: number;
  /** Effective business tax rate on profit. */
  taxRate: number;
  note: string;
}

export const CITIES: CityProfile[] = [
  { id: "mexico-city", label: "Mexico City", country: "Mexico", rentFactor: 0.8, demandFactor: 1.1, laborFactor: 0.7, taxRate: 0.18, note: "Huge population, cheap labor, moderate rent." },
  { id: "seoul", label: "Seoul", country: "South Korea", rentFactor: 1.3, demandFactor: 1.15, laborFactor: 1.1, taxRate: 0.2, note: "Dense, trend-driven, pricey rent." },
  { id: "new-york", label: "New York", country: "USA", rentFactor: 2.2, demandFactor: 1.3, laborFactor: 1.8, taxRate: 0.24, note: "Massive demand, brutal rent and wages." },
  { id: "los-angeles", label: "Los Angeles", country: "USA", rentFactor: 1.7, demandFactor: 1.2, laborFactor: 1.5, taxRate: 0.23, note: "Big market, car-dependent, high costs." },
  { id: "london", label: "London", country: "UK", rentFactor: 1.9, demandFactor: 1.2, laborFactor: 1.6, taxRate: 0.22, note: "Global customers, expensive everything." },
  { id: "tokyo", label: "Tokyo", country: "Japan", rentFactor: 1.5, demandFactor: 1.25, laborFactor: 1.2, taxRate: 0.21, note: "Enormous foot traffic, quality-obsessed buyers." },
  { id: "toronto", label: "Toronto", country: "Canada", rentFactor: 1.4, demandFactor: 1.05, laborFactor: 1.3, taxRate: 0.2, note: "Stable, diverse, mid-high costs." },
  { id: "sydney", label: "Sydney", country: "Australia", rentFactor: 1.5, demandFactor: 1.0, laborFactor: 1.5, taxRate: 0.21, note: "High wages, smaller but rich market." },
  { id: "berlin", label: "Berlin", country: "Germany", rentFactor: 1.1, demandFactor: 1.05, laborFactor: 1.2, taxRate: 0.22, note: "Startup-friendly, moderate rent." },
  { id: "sao-paulo", label: "São Paulo", country: "Brazil", rentFactor: 0.7, demandFactor: 1.15, laborFactor: 0.6, taxRate: 0.19, note: "Giant market, low labor cost, price-sensitive." },
  { id: "mumbai", label: "Mumbai", country: "India", rentFactor: 0.6, demandFactor: 1.3, laborFactor: 0.4, taxRate: 0.17, note: "Enormous demand, very low labor cost, thin prices." },
  { id: "small-town", label: "Small town", country: "Anywhere", rentFactor: 0.45, demandFactor: 0.55, laborFactor: 0.8, taxRate: 0.15, note: "Cheap rent, tiny market, everyone knows you." },
];

export const cityById = (id: string | undefined): CityProfile =>
  CITIES.find((c) => c.id === id) ?? CITIES[0];

export const DIFFICULTIES: Record<
  Difficulty,
  { label: string; startingCash: number; demandFactor: number; blurb: string }
> = {
  easy: { label: "Easy", startingCash: 1500, demandFactor: 1.15, blurb: "$1,500 start, friendlier demand. Learn the ropes." },
  normal: { label: "Normal", startingCash: 1000, demandFactor: 1, blurb: "$1,000 start. Reality as-is — or enter the real money you actually have." },
  hard: { label: "Hard", startingCash: 600, demandFactor: 0.85, blurb: "$600 start, thinner demand. No mercy." },
};

export const SCENARIOS: Record<
  Scenario,
  { label: string; demandFactor: number; costFactor: number; blurb: string }
> = {
  normal: { label: "Normal market", demandFactor: 1, costFactor: 1, blurb: "No macro surprises baked in." },
  recession: { label: "Recession", demandFactor: 0.78, costFactor: 1, blurb: "Customers cut spending all season. Demand −22%." },
  viral: { label: "Viral trend", demandFactor: 1.25, costFactor: 1, blurb: "Your category is trending. Demand +25% — don't overproduce." },
  "supplier-shock": { label: "Supplier shock", demandFactor: 1, costFactor: 1.3, blurb: "Materials spike. Unit cost +30% all season." },
};

export interface CategoryBaseline {
  key: string;
  name: string;
  product: string;
  targetCustomer: string;
  channel: string;
  baseDemand: number;
  basePrice: number;
  /** Honest unit-cost band as share of price: [min, typical, max]. */
  costShare: [number, number, number];
  /** How the unit cost splits: materials / labor / packaging / fees (sums ~1). */
  costSplit: { materials: number; labor: number; packaging: number; fees: number };
  fixedWeeklyCost: number;
  priceElasticity: number;
  wasteRate: number;
  imageKeyword: string;
  initialFeedback: string;
}

const GENERIC: CategoryBaseline = {
  key: "generic", name: "My Business", product: "one sale",
  targetCustomer: "local customers", channel: "social media",
  baseDemand: 35, basePrice: 15, costShare: [0.35, 0.53, 0.7],
  costSplit: { materials: 0.45, labor: 0.35, packaging: 0.1, fees: 0.1 },
  fixedWeeklyCost: 75, priceElasticity: 1.6, wasteRate: 0.7,
  imageKeyword: "founder workspace",
  initialFeedback: "Your margin is thin once waste and fixed costs land, and demand for a brand-new seller is small. The risk: producing for customers who do not exist yet.",
};

const CATEGORIES: [RegExp, CategoryBaseline][] = [
  [/dropship|shopify|amazon seller|e-?commerce|online store|sell online/, { ...GENERIC, key: "dropshipping", name: "Dropshipping Store", product: "one shipped order", targetCustomer: "online shoppers", channel: "online store", baseDemand: 32, basePrice: 29, costShare: [0.48, 0.66, 0.82], costSplit: { materials: 0.62, labor: 0.12, packaging: 0.14, fees: 0.12 }, fixedWeeklyCost: 120, priceElasticity: 1.9, wasteRate: 0.35, imageKeyword: "tech office", initialFeedback: "You own no product and no audience — you rent both, from suppliers and ad platforms. Shipping time and ad cost decide if this lives." }],
  [/car wash|detailing/, { ...GENERIC, key: "car-wash", name: "Mobile Car Wash", product: "one car wash", targetCustomer: "apartment residents with cars", channel: "door-to-door + building chats", baseDemand: 40, basePrice: 25, costShare: [0.28, 0.36, 0.5], costSplit: { materials: 0.2, labor: 0.65, packaging: 0.05, fees: 0.1 }, fixedWeeklyCost: 120, priceElasticity: 1.4, wasteRate: 1, imageKeyword: "car wash", initialFeedback: "Labor is your real cost and unsold slots vanish — you cannot inventory a Tuesday. Biggest risk: price above local washers and apartment customers simply drive to them." }],
  [/tutor|teach|lesson|class|math|english/, { ...GENERIC, key: "tutoring", name: "Tutoring", product: "1-hour lesson", targetCustomer: "students who need grades up", channel: "word of mouth at school", baseDemand: 20, basePrice: 30, costShare: [0.1, 0.17, 0.3], costSplit: { materials: 0.15, labor: 0.7, packaging: 0.05, fees: 0.1 }, fixedWeeklyCost: 40, priceElasticity: 1.1, wasteRate: 1, imageKeyword: "tutoring students", initialFeedback: "Great margin, hard ceiling: your hours. Empty slots are pure waste and parents compare your price to every other tutor instantly." }],
  [/sticker|pin|art|draw|print/, { ...GENERIC, key: "stickers", name: "Sticker Shop", product: "custom sticker", targetCustomer: "students who decorate laptops", channel: "Instagram", baseDemand: 45, basePrice: 6, costShare: [0.3, 0.4, 0.55], costSplit: { materials: 0.5, labor: 0.25, packaging: 0.15, fees: 0.1 }, fixedWeeklyCost: 45, priceElasticity: 1.9, wasteRate: 0.5, imageKeyword: "stickers art", initialFeedback: "Impulse product: elasticity is brutal, so a price hike kills volume. Unsold designs go stale fast — small batches or waste eats the margin." }],
  [/bak|cookie|cake|bread|pastry/, { ...GENERIC, key: "bakery", name: "Baking", product: "baked good", targetCustomer: "hungry students and neighbors", channel: "school hallway + Instagram", baseDemand: 60, basePrice: 8, costShare: [0.35, 0.45, 0.6], costSplit: { materials: 0.55, labor: 0.3, packaging: 0.1, fees: 0.05 }, fixedWeeklyCost: 90, priceElasticity: 1.3, wasteRate: 1, imageKeyword: "bakery cookies", initialFeedback: "Everything unsold today is trash tonight. Your whole game is forecasting demand — overproduce and the waste line eats the week." }],
  [/coffee|cafe|espresso|latte|drink|juice|smoothie/, { ...GENERIC, key: "coffee", name: "Coffee Stand", product: "one drink", targetCustomer: "morning commuters and students", channel: "foot traffic + social", baseDemand: 90, basePrice: 5.5, costShare: [0.3, 0.4, 0.55], costSplit: { materials: 0.5, labor: 0.35, packaging: 0.1, fees: 0.05 }, fixedWeeklyCost: 160, priceElasticity: 1.2, wasteRate: 0.9, imageKeyword: "coffee shop", initialFeedback: "Volume looks great until rent, milk waste, and the cafe across the street enter the math. Location demand is capped no matter your price." }],
  [/resell|sneaker|shoe|streetwear|thrift|vintage|cloth/, { ...GENERIC, key: "resale", name: "Resale", product: "resold item", targetCustomer: "sneaker and streetwear fans", channel: "Instagram / marketplace", baseDemand: 18, basePrice: 95, costShare: [0.55, 0.65, 0.8], costSplit: { materials: 0.82, labor: 0.08, packaging: 0.05, fees: 0.05 }, fixedWeeklyCost: 60, priceElasticity: 1.6, wasteRate: 0.4, imageKeyword: "sneakers resale", initialFeedback: "Thin margin on expensive inventory: one wrong size ties up hundreds. Buyers know market price to the dollar, so overpricing means zero sales." }],
  [/app|software|saas|website|platform|ai tool/, { ...GENERIC, key: "software", name: "Software Tool", product: "monthly subscription", targetCustomer: "small teams online", channel: "product hunt + social", baseDemand: 35, basePrice: 20, costShare: [0.2, 0.3, 0.45], costSplit: { materials: 0.3, labor: 0.45, packaging: 0.05, fees: 0.2 }, fixedWeeklyCost: 140, priceElasticity: 2.0, wasteRate: 0.3, imageKeyword: "tech office", initialFeedback: "Near-zero delivery cost, savage churn and ad costs. Free alternatives cap your price — elasticity will punish any hike." }],
  [/gym|fitness|train|boxing|yoga/, { ...GENERIC, key: "fitness", name: "Fitness Coaching", product: "one session", targetCustomer: "beginners nearby", channel: "Instagram + referrals", baseDemand: 25, basePrice: 25, costShare: [0.15, 0.24, 0.4], costSplit: { materials: 0.15, labor: 0.7, packaging: 0.05, fees: 0.1 }, fixedWeeklyCost: 80, priceElasticity: 1.4, wasteRate: 1, imageKeyword: "fitness gym", initialFeedback: "Capacity is your inventory and it expires hourly. No-shows and empty slots are waste you already paid rent for." }],
  [/food|taco|burger|pizza|restaurant|meal|snack/, { ...GENERIC, key: "food", name: "Food Stand", product: "one meal", targetCustomer: "hungry people nearby", channel: "foot traffic", baseDemand: 80, basePrice: 12, costShare: [0.4, 0.5, 0.65], costSplit: { materials: 0.6, labor: 0.28, packaging: 0.08, fees: 0.04 }, fixedWeeklyCost: 180, priceElasticity: 1.3, wasteRate: 1, imageKeyword: "restaurant food", initialFeedback: "Food cost near 50% plus spoilage is the industry killer. Demand is location-capped; cooking for imaginary crowds is a donation." }],
];

export function categoryFor(idea: string): CategoryBaseline {
  const text = (idea || "").toLowerCase();
  for (const [pattern, cat] of CATEGORIES) if (pattern.test(text)) return cat;
  return GENERIC;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Derive the real unit cost. Nobody picks this number — not the user, not
 * the AI. Category cost structure × city labor, clamped to the category's
 * honest band of price. Returns the full stack so the UI can show WHY.
 */
export function deriveCostStack(
  cat: CategoryBaseline,
  basePrice: number,
  city: CityProfile,
  scenario: Scenario = "normal",
): CostBreakdown {
  const typical = basePrice * Math.min(0.88, cat.costShare[1] + 0.10); // harder: real margins are thin
  const s = cat.costSplit;
  // Labor slice scales with city wages; materials/packaging/fees don't.
  const materials = typical * s.materials;
  const labor = typical * s.labor * city.laborFactor;
  const packaging = typical * s.packaging;
  const fees = typical * s.fees;
  let total = (materials + labor + packaging + fees) * SCENARIOS[scenario].costFactor;
  total = clamp(total, basePrice * cat.costShare[0], basePrice * cat.costShare[2] * 1.15);
  const scale = total / Math.max(materials + labor + packaging + fees, 0.01);
  return {
    materials: round2(materials * scale),
    labor: round2(labor * scale),
    packaging: round2(packaging * scale),
    fees: round2(fees * scale),
    total: round2(total),
  };
}

export interface IdeaEstimate {
  category: CategoryBaseline;
  bannerUrl: string;
  basePrice: number;
  costStack: CostBreakdown;
  unitCost: number;
  marginPct: number;
  baseDemand: number;
  marketCap: number;
  fixedWeeklyCost: number;
  taxRate: number;
  elasticity: number;
  wasteRate: number;
  breakEvenUnits: number | null;
}

/** Instant estimate for the live preview — same math the server launches with. */
export function estimateIdea(
  idea: string,
  cityId: string,
  difficulty: Difficulty = "normal",
  scenario: Scenario = "normal",
  effects?: CombinedEffects,
): IdeaEstimate {
  const cat = categoryFor(idea);
  const city = cityById(cityId);
  const priceMatch = (idea || "").match(/\$\s?(\d+(?:\.\d+)?)/);
  const rawPrice = priceMatch
    ? clamp(parseFloat(priceMatch[1]), 0.5, 10000)
    : cat.basePrice;
  const basePrice = Math.round(rawPrice * (effects?.priceFactor ?? 1) * 100) / 100;
  const rawStack = deriveCostStack(cat, basePrice, city, scenario);
  const cf = effects?.costFactor ?? 1;
  const costStack: CostBreakdown = cf === 1 ? rawStack : {
    materials: round2(rawStack.materials * cf),
    labor: round2(rawStack.labor * cf),
    packaging: round2(rawStack.packaging * cf),
    fees: round2(rawStack.fees * cf),
    total: round2(Math.min(rawStack.total * cf, basePrice * 0.92)),
  };
  const baseDemand = Math.round(
    clamp(
      cat.baseDemand * 0.75 * city.demandFactor * DIFFICULTIES[difficulty].demandFactor * SCENARIOS[scenario].demandFactor * (effects?.demandFactor ?? 1),
      8, 140,
    ),
  );
  const cappedDemand = effects?.capacityCap
    ? Math.min(baseDemand, effects.capacityCap)
    : baseDemand;
  const fixedWeeklyCost = Math.max(10, Math.round(cat.fixedWeeklyCost * 1.6 * city.rentFactor + (effects?.fixedAdd ?? 0)));
  const margin = basePrice - costStack.total;
  return {
    category: cat,
    bannerUrl: bannerFor(cat.imageKeyword || idea).bannerUrl,
    basePrice,
    costStack,
    unitCost: costStack.total,
    marginPct: basePrice > 0 ? Math.round((margin / basePrice) * 100) : 0,
    baseDemand: cappedDemand,
    marketCap: Math.round(cappedDemand * 2.2),
    fixedWeeklyCost,
    taxRate: city.taxRate,
    elasticity: clamp(cat.priceElasticity + (effects?.elasticityDelta ?? 0), 1.1, 2.2),
    wasteRate: clamp(cat.wasteRate + (effects?.wasteDelta ?? 0), 0, 1),
    breakEvenUnits: margin > 0 ? Math.ceil((fixedWeeklyCost + 50) / margin) : null,
  };
}
