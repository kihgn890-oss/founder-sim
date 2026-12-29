import { askGeminiJson } from "@/lib/gemini";
import {
  DIFFICULTIES,
  categoryFor,
  cityById,
  deriveCostStack,
  estimateIdea,
} from "@/lib/economics";
import { combineEffects } from "@/lib/branching";
import { analyzeCustomWithAi, sanitizeCustom } from "@/lib/custom-ai";
import { composeIdea } from "@/lib/custom";
import {
  allocationDollars,
  cardLast4,
  freshBank,
  ledgerEntry,
} from "@/lib/bank";
import type {
  BusinessCard,
  CapitalAllocation,
  CompanyState,
  Difficulty,
  Scenario,
} from "@/lib/types";

interface AiHints {
  name?: string;
  product?: string;
  targetCustomer?: string;
  channel?: string;
  basePrice?: number;
  imageKeyword?: string;
  initialFeedback?: string;
}

const clamp = (n: number, lo: number, hi: number, fallback: number) =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    idea?: string;
    companyName?: string;
    location?: string;
    cityId?: string;
    difficulty?: Difficulty;
    scenario?: Scenario;
    selections?: Record<string, string>;
    custom?: unknown; // Build-it-your-way free-form input
    startingCapital?: number; // user's real money amount, overrides difficulty
    card?: Partial<BusinessCard>;
    allocation?: Partial<CapitalAllocation>;
    // NOTE: unitCost is deliberately never read from the client.
  };
  const custom = sanitizeCustom(body.custom);
  const idea = (custom ? composeIdea(custom) : (body.idea || "").trim()).slice(0, 1000);
  if (!idea) {
    return Response.json({ error: "Describe your business idea first." }, { status: 400 });
  }
  const city = cityById(body.cityId);
  const difficulty: Difficulty =
    body.difficulty && body.difficulty in DIFFICULTIES ? body.difficulty : "normal";
  const scenario: Scenario =
    body.scenario && ["normal", "recession", "viral", "supplier-shock"].includes(body.scenario)
      ? body.scenario
      : "normal";

  const cat = categoryFor(idea);
  // Branching selections are choice IDs only — server recomputes effects.
  const { effects, choices } = combineEffects(cat.key, body.selections ?? {});
  // Build it your way: AI/heuristic calculates demand/supply/price from the
  // user's own description (factors clamped, unit cost still derived).
  const customEst = custom
    ? await analyzeCustomWithAi(custom, city.id, difficulty, scenario, effects)
    : null;
  const est = customEst ?? estimateIdea(idea, city.id, difficulty, scenario, effects);

  // AI may only suggest presentation + a market price. Cost, demand, tax and
  // fixed costs come from the deterministic economics model — nobody, human
  // or AI, gets to pick a fake unit cost.
  const ai = custom ? null : await askGeminiJson<AiHints>(
    `You are a blunt, realistic startup economist. Given a business idea and city, return strict JSON:
- name (short business name), product (what one sale is), targetCustomer, channel
- basePrice (realistic selling price per unit USD in this city)
- imageKeyword (2-word visual search query, e.g. "car wash")
- initialFeedback (2 blunt sentences critiquing unit economics and biggest risk)
Do NOT include any cost figures.
City: ${city.label}, ${city.country}
Company Name: ${body.companyName || "(unnamed)"}
Business Idea: ${idea}`,
  );

  const basePrice = ai
    ? clamp(Number(ai.basePrice), est.basePrice * 0.5, est.basePrice * 2, est.basePrice)
    : est.basePrice;
  const rawStack = deriveCostStack(cat, basePrice, city, scenario);
  const cf = effects.costFactor;
  const costBreakdown = {
    materials: Math.round(rawStack.materials * cf * 100) / 100,
    labor: Math.round(rawStack.labor * cf * 100) / 100,
    packaging: Math.round(rawStack.packaging * cf * 100) / 100,
    fees: Math.round(rawStack.fees * cf * 100) / 100,
    total: Math.round(Math.min(rawStack.total * cf, basePrice * 0.92) * 100) / 100,
  };
  // Real-money mode: user-entered capital wins over difficulty default.
  const startingCash = Number.isFinite(Number(body.startingCapital)) && Number(body.startingCapital) > 0
    ? Math.round(Math.min(100000, Math.max(50, Number(body.startingCapital))))
    : DIFFICULTIES[difficulty].startingCash;
  const companyName = (body.companyName?.trim() || String(ai?.name || cat.name)).slice(0, 60);
  // Allocation: percentages clamped, sum capped at 100, rest = operating cash.
  const pct = (n: unknown, fb: number) =>
    Number.isFinite(Number(n)) ? Math.min(80, Math.max(0, Number(n))) : fb;
  let allocation: CapitalAllocation = {
    inventoryPct: pct(body.allocation?.inventoryPct, 25),
    marketingPct: pct(body.allocation?.marketingPct, 10),
    equipmentPct: pct(body.allocation?.equipmentPct, 10),
    savingsPct: pct(body.allocation?.savingsPct, 20),
  };
  const allocSum = allocation.inventoryPct + allocation.marketingPct + allocation.equipmentPct + allocation.savingsPct;
  if (allocSum > 100) {
    const k = 100 / allocSum;
    allocation = {
      inventoryPct: allocation.inventoryPct * k,
      marketingPct: allocation.marketingPct * k,
      equipmentPct: allocation.equipmentPct * k,
      savingsPct: allocation.savingsPct * k,
    };
  }
  const alloc = allocationDollars(allocation, startingCash);
  const startingInventory = costBreakdown.total > 0
    ? Math.min(Math.floor(alloc.inventory / costBreakdown.total), est.marketCap * 2)
    : 0;
  const inventorySpent = Math.round(startingInventory * costBreakdown.total * 100) / 100;
  // Equipment: better tools -> rating + demand via brandBoost, waste handled by rating.
  const equipmentBoost = Math.min(0.06, alloc.equipment / 8000);
  const marketingBoost = Math.min(0.15, alloc.marketing / 3200);
  const cashAfterAlloc = Math.round((startingCash - inventorySpent - alloc.marketing - alloc.equipment) * 100) / 100;
  const bank = freshBank(startingCash, alloc.savings);
  bank.equipmentValue = alloc.equipment;
  const pushAlloc = (label: string, amount: number, detail: string) => {
    if (amount <= 0) return;
    bank.ledger.push(ledgerEntry({
      week: 0, label, detail, amount: -amount,
      cashAfter: cashAfterAlloc, debtAfter: 0, kind: "allocation",
    }));
  };
  pushAlloc("Opening inventory purchase", inventorySpent, `${startingInventory} units ready for Week 1`);
  pushAlloc("Prepaid launch marketing", alloc.marketing, "brand boost that decays weekly");
  pushAlloc("Equipment purchase", alloc.equipment, "better tools, better rating");
  if (alloc.savings > 0) {
    bank.ledger.push(ledgerEntry({
      week: 0, label: "Moved to savings reserve",
      detail: "still your cash, earns 0.15%/week, counts as runway",
      amount: 0, cashAfter: cashAfterAlloc, debtAfter: 0, kind: "allocation",
    }));
  }
  const cardStyles = ["obsidian", "emerald", "royal", "sunset", "arctic", "crimson"];
  const cardIcons = ["rocket", "crown", "zap", "gem", "flame", "leaf"];
  const card: BusinessCard = {
    holderName: String(body.card?.holderName || companyName).slice(0, 40),
    style: (cardStyles.includes(String(body.card?.style)) ? body.card?.style : "obsidian") as BusinessCard["style"],
    icon: (cardIcons.includes(String(body.card?.icon)) ? body.card?.icon : "rocket") as BusinessCard["icon"],
    last4: cardLast4(companyName + idea),
    network: "VenturePay",
    loadedAmount: startingCash,
  };

  const state: CompanyState = {
    name: companyName,
    product: String(custom?.sell || effects.productLabel || ai?.product || cat.product).slice(0, 80),
    targetCustomer: String(custom?.buyers || ai?.targetCustomer || cat.targetCustomer).slice(0, 120),
    channel: String(custom?.whereHow || effects.channelLabel || ai?.channel || cat.channel).slice(0, 80),
    idea,
    location: city.label,
    bannerUrl: est.bannerUrl,
    imageKeyword: String(ai?.imageKeyword || cat.imageKeyword).slice(0, 60),
    initialFeedback: String(customEst?.analysis.feedback || ai?.initialFeedback || cat.initialFeedback).slice(0, 400),
    week: 1,
    maxWeeks: 12,
    cash: cashAfterAlloc,
    startingCash,
    debt: 0,
    maxDebt: bank.creditLimit,
    weeklyInterestRate: 0.005,
    isBankrupt: false,
    price: basePrice,
    basePrice,
    competitorPrice: Math.round(basePrice * 0.96 * 100) / 100, // rivals start slightly cheaper
    unitCost: costBreakdown.total,
    costBreakdown,
    cityId: city.id,
    difficulty,
    scenario,
    fixedCostWeekly: est.fixedWeeklyCost,
    taxRate: city.taxRate,
    wasteRate: est.wasteRate,
    inventory: startingInventory,
    customersTotal: 0,
    rating: Math.min(5, Math.max(1, 3.8 + effects.ratingDelta + equipmentBoost)),
    baseDemand: est.baseDemand,
    marketCap: est.marketCap,
    elasticity: est.elasticity,
    history: [],
    aiPowered: ai !== null || (customEst?.analysis.aiPowered ?? false),
    categoryKey: cat.key,
    setupChoices: choices,
    card,
    allocation,
    bank,
    brandBoost: Math.round((marketingBoost + equipmentBoost) * 1000) / 1000,
    supplyCapacity: customEst?.analysis.supplyCapacity ?? ({ tutoring: 12, "car-wash": 18, fitness: 14, resale: 8, dropshipping: 40 } as Record<string, number>)[cat.key],
    leadTimeDays: customEst?.analysis.leadTimeDays,
    customInput: custom ?? undefined,
    customAnalysis: customEst?.analysis,
  };
  return Response.json({ state });
}
