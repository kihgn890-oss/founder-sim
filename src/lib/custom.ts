import {
  DIFFICULTIES,
  SCENARIOS,
  categoryFor,
  cityById,
  deriveCostStack,
  type IdeaEstimate,
} from "./economics";
import { bannerFor } from "./images";
import type { CombinedEffects } from "./branching";
import type {
  CustomAnalysis,
  CustomBusinessInput,
  Difficulty,
  ReasoningLine,
  Scenario,
} from "./types";

/**
 * "Build it your way": the user describes THEIR business in free form and
 * this module calculates the economics from that description — demand,
 * supply capacity, market price, locked derived unit cost, elasticity,
 * fixed costs, waste, risks — with every assumption explained in plain
 * words ("why demand is X"). Runs client-side for live recalculation as
 * they type; the server reruns it (plus optional Gemini refinement) at
 * launch, so client numbers are never trusted.
 */

export const EMPTY_CUSTOM: CustomBusinessInput = {
  sell: "",
  buyers: "",
  whereHow: "",
  priceGuess: undefined,
  sourcing: "",
  hoursPerWeek: 10,
  startingSituation: "",
};

export function composeIdea(c: CustomBusinessInput): string {
  return [
    c.sell,
    c.buyers && `for ${c.buyers}`,
    c.whereHow && `sold via ${c.whereHow}`,
    c.sourcing && `made/sourced by ${c.sourcing}`,
  ]
    .filter(Boolean)
    .join(", ")
    .slice(0, 1000);
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round2 = (n: number) => Math.round(n * 100) / 100;
const has = (text: string, re: RegExp) => re.test(text);

/** Units one person can make/serve per hour, by how the work is done. */
function unitsPerHour(catKey: string, sourcing: string): { rate: number; why: string } {
  const s = sourcing.toLowerCase();
  if (has(s, /dropship|supplier ships|print.on.demand|fulfillment/))
    return { rate: 40, why: "a supplier ships for you, so your time goes to orders and support, not production" };
  if (has(s, /wholesale|bulk|factory|manufacturer|import/))
    return { rate: 25, why: "you buy finished stock in bulk — your bottleneck is packing and selling, not making" };
  if (has(s, /handmade|myself|by hand|home|bake|cook|draw|sew|craft/))
    return { rate: catKey === "bakery" || catKey === "food" ? 6 : 4, why: "you make every unit yourself, so your hours are the factory" };
  if (["tutoring", "fitness", "car-wash"].includes(catKey))
    return { rate: 1, why: "this is a service: one customer takes about an hour of you" };
  if (["coffee", "food", "bakery"].includes(catKey))
    return { rate: 8, why: "batch prep lets you serve several customers per hour" };
  return { rate: 6, why: "solo production/packing pace for this kind of product" };
}

export interface CustomEstimate extends IdeaEstimate {
  analysis: CustomAnalysis;
}

/**
 * Heuristic analysis. `ai` (server-only Gemini refinement) may nudge the
 * factors within hard clamps — it can never set unit cost or break the
 * market cap, so the exploit stays dead either way.
 */
export interface AiFactors {
  demandFactor?: number;
  priceFactor?: number;
  elasticity?: number;
  capacityFactor?: number;
  leadTimeDays?: number;
  risks?: string[];
  feedback?: string;
  extraReasoning?: ReasoningLine[];
}

export function analyzeCustom(
  input: CustomBusinessInput,
  cityId: string,
  difficulty: Difficulty = "normal",
  scenario: Scenario = "normal",
  effects?: CombinedEffects,
  ai?: AiFactors | null,
): CustomEstimate {
  const city = cityById(cityId);
  const idea = composeIdea(input);
  const cat = categoryFor(idea);
  const text = `${input.sell} ${input.buyers} ${input.whereHow} ${input.sourcing} ${input.startingSituation}`.toLowerCase();
  const reasoning: ReasoningLine[] = [];
  const risks: string[] = [];

  /* ---- Market price: category reality, checked against their guess ---- */
  let priceFactor = 1;
  const priceNotes: string[] = [];
  if (has(text, /luxury|premium|high.end|designer/)) { priceFactor *= 1.5; priceNotes.push("premium positioning"); }
  if (has(text, /business|companies|b2b|offices|clients/)) { priceFactor *= 1.6; priceNotes.push("businesses pay more than consumers"); }
  if (has(text, /cheap|budget|affordable|discount/)) { priceFactor *= 0.75; priceNotes.push("budget positioning"); }
  if (has(text, /kids|students|school/)) { priceFactor *= 0.85; priceNotes.push("students have little money"); }
  priceFactor *= clamp(ai?.priceFactor ?? 1, 0.6, 1.7);
  const marketPrice = round2(cat.basePrice * priceFactor * (effects?.priceFactor ?? 1));
  const guess = input.priceGuess && input.priceGuess > 0 ? input.priceGuess : null;
  reasoning.push({
    label: "Market price",
    value: `$${marketPrice.toFixed(2)}`,
    why: `Similar ${cat.name.toLowerCase()} sales go for ~$${cat.basePrice} in a market like ${city.label}${priceNotes.length ? `, adjusted for ${priceNotes.join(" + ")}` : ""}.` +
      (guess
        ? guess > marketPrice * 1.4
          ? ` Your guess ($${guess}) is ${Math.round((guess / marketPrice - 1) * 100)}% above what buyers actually pay — demand will collapse up there.`
          : guess < marketPrice * 0.6
            ? ` Your guess ($${guess}) is well under market — you'd leave money on every sale.`
            : ` Your guess ($${guess}) is in the realistic zone.`
        : ""),
  });

  /* ---- Demand: reachable weekly buyers for a brand-new solo seller ---- */
  let demandFactor = 1;
  const demandNotes: string[] = [];
  if (has(text, /instagram|tiktok|online|internet|social|youtube|etsy|shopify|amazon/)) { demandFactor *= 1.25; demandNotes.push("online reach beyond your street"); }
  if (has(text, /school|students|classmates|hallway/)) { demandFactor *= 0.8; demandNotes.push("one school is a small pond"); }
  if (has(text, /followers|audience|community|subscribers|already sell|existing customers/)) { demandFactor *= 1.45; demandNotes.push("you start with an audience most beginners don't have"); }
  if (has(text, /business|companies|b2b|offices/)) { demandFactor *= 0.55; demandNotes.push("fewer business buyers, but each pays more"); }
  if (has(text, /everyone|anyone|all people/)) { demandFactor *= 0.9; demandNotes.push("'everyone' usually means no clear buyer — vague targeting converts worse"); }
  if (has(text, /door.to.door|local|neighborhood|street|foot traffic|market stall/)) { demandFactor *= 0.9; demandNotes.push("local foot traffic only"); }
  if (has(text, /niche|specific|only for/)) { demandFactor *= 0.85; demandNotes.push("niche = smaller but keener buyers"); }
  demandFactor *= clamp(ai?.demandFactor ?? 1, 0.5, 1.8);
  const demandWeekly = Math.round(clamp(
    cat.baseDemand * city.demandFactor * DIFFICULTIES[difficulty].demandFactor *
      SCENARIOS[scenario].demandFactor * demandFactor * (effects?.demandFactor ?? 1),
    8, 140,
  ));
  const marketCap = Math.round(demandWeekly * 2.2);
  reasoning.push({
    label: "Demand",
    value: `~${demandWeekly} buyers/week (hard cap ${marketCap})`,
    why: `A new solo ${cat.name.toLowerCase()} seller in ${city.label} realistically reaches ~${Math.round(cat.baseDemand * city.demandFactor)} buyers/week at market price${demandNotes.length ? `; adjusted: ${demandNotes.join("; ")}` : ""}. The cap is everyone reachable — ads can't invent people.`,
  });

  /* ---- Supply: their hours × production rate, sourcing lead time ---- */
  const hours = clamp(Number(input.hoursPerWeek) || 10, 1, 80);
  const { rate, why: rateWhy } = unitsPerHour(cat.key, input.sourcing);
  let supplyCapacity = Math.round(clamp(hours * rate * clamp(ai?.capacityFactor ?? 1, 0.5, 2), 3, 600));
  if (effects?.capacityCap) supplyCapacity = Math.min(supplyCapacity, effects.capacityCap);
  const leadTimeDays = Math.round(clamp(
    ai?.leadTimeDays ??
      (has(text, /dropship|aliexpress|china|import|overseas/) ? 10
        : has(text, /wholesale|supplier|order/) ? 4
        : has(text, /print.on.demand/) ? 3
        : 1),
    0, 21,
  ));
  reasoning.push({
    label: "Supply capacity",
    value: `${supplyCapacity} units/week · ${leadTimeDays}-day lead time`,
    why: `${hours}h/week × ~${rate} units/hour because ${rateWhy}.` +
      (supplyCapacity < demandWeekly
        ? ` Your capacity (${supplyCapacity}) is BELOW demand (${demandWeekly}) — you will stock out; your time, not customers, is the bottleneck.`
        : ` Capacity covers demand, so customers are the bottleneck, not you.`),
  });
  if (leadTimeDays >= 7) risks.push(`Long lead time (${leadTimeDays} days): customers wait, refund, and leave bad reviews while the supplier ships.`);
  if (supplyCapacity < demandWeekly * 0.7) risks.push("Severe capacity limit: most demand goes unserved unless you raise price or add hours/help.");

  /* ---- Elasticity, waste, fixed costs ---- */
  let elasticity = cat.priceElasticity;
  if (has(text, /essential|need|daily|must|exam|grades/)) elasticity -= 0.25;
  if (has(text, /luxury|impulse|fun|treat|gift|trend/)) elasticity += 0.25;
  elasticity = clamp(ai?.elasticity ?? elasticity + (effects?.elasticityDelta ?? 0), 1.1, 2.2);
  reasoning.push({
    label: "Price elasticity",
    value: `${elasticity.toFixed(1)}×`,
    why: elasticity >= 1.8
      ? "Impulse/luxury buy: price up 10% and demand falls ~" + Math.round(elasticity * 10) + "%. Greedy pricing kills this business fast."
      : elasticity <= 1.3
        ? "Near-necessity: buyers need it, so demand falls slower when price rises — but rivals still cap you."
        : "Normal sensitivity: every price hike trades volume for margin, and above rivals buyers switch.",
  });

  let wasteRate = cat.wasteRate;
  if (has(text, /fresh|perishable|food|bake|daily|expires/)) wasteRate = Math.max(wasteRate, 0.95);
  if (has(text, /digital|download|online course|ebook|software/)) wasteRate = Math.min(wasteRate, 0.15);
  if (has(text, /dropship|print.on.demand|made to order|preorder/)) wasteRate = Math.min(wasteRate, 0.3);
  wasteRate = clamp(wasteRate + (effects?.wasteDelta ?? 0), 0, 1);
  reasoning.push({
    label: "Waste",
    value: `${Math.round(wasteRate * 100)}% of unsold`,
    why: wasteRate >= 0.9
      ? "Unsold stock/capacity expires — producing past demand is buying trash."
      : wasteRate <= 0.35
        ? "Made-to-order/digital: little spoils, but cash still sits in slow inventory."
        : "Part of unsold stock goes stale each week; overproduction quietly eats margin.",
  });

  let fixed = cat.fixedWeeklyCost * city.rentFactor + (effects?.fixedAdd ?? 0);
  const fixedNotes: string[] = [];
  if (has(text, /shopify|website|platform|subscription|software|app fee/)) { fixed += 35; fixedNotes.push("platform/subscriptions"); }
  if (has(text, /rent|stall|booth|shop|storefront|lease/)) { fixed += 90 * city.rentFactor; fixedNotes.push("rent/stall in " + city.label); }
  if (has(text, /already have|own equipment|have tools|from home|bedroom|garage/)) { fixed -= 25; fixedNotes.push("you already own the setup, so less overhead"); }
  if (has(text, /permit|license|insurance/)) { fixed += 20; fixedNotes.push("permits/insurance"); }
  const fixedWeeklyCost = Math.max(10, Math.round(fixed));
  reasoning.push({
    label: "Fixed costs",
    value: `$${fixedWeeklyCost}/week`,
    why: `Base overhead for ${cat.name.toLowerCase()} in ${city.label} (rent factor ×${city.rentFactor})${fixedNotes.length ? `, plus/minus: ${fixedNotes.join(", ")}` : ""}. This bill arrives whether you sell or not.`,
  });

  /* ---- Locked unit cost (derived, never user/AI-set) ---- */
  const rawStack = deriveCostStack(cat, marketPrice, city, scenario);
  const cf = effects?.costFactor ?? 1;
  const costStack = cf === 1 ? rawStack : {
    materials: round2(rawStack.materials * cf),
    labor: round2(rawStack.labor * cf),
    packaging: round2(rawStack.packaging * cf),
    fees: round2(rawStack.fees * cf),
    total: round2(Math.min(rawStack.total * cf, marketPrice * 0.92)),
  };
  reasoning.push({
    label: "Unit cost (locked)",
    value: `$${costStack.total.toFixed(2)} of $${marketPrice.toFixed(2)} price`,
    why: `Materials $${costStack.materials} + your labor at ${city.label} wages $${costStack.labor} + packaging/delivery $${costStack.packaging} + payment/platform fees $${costStack.fees}. Real making costs — nobody gets to wish these away.`,
  });

  if (has(text, /no experience|beginner|first time|never/)) risks.push("No experience yet: expect slower production and early mistakes — rating will take hits.");
  if (has(text, /competitor|many sellers|saturated|everyone sells/)) risks.push("Crowded market: rivals match your price cuts and undercut your hikes.");
  if (demandWeekly < 20) risks.push("Thin demand: a bad week or two can erase the month. Fixed costs don't shrink with sales.");
  if (costStack.total / marketPrice > 0.65) risks.push("Thin margin: cost eats over 65% of price, so waste or ads can flip a week negative.");
  for (const r of ai?.risks ?? []) if (r && risks.length < 5) risks.push(String(r).slice(0, 200));
  if (risks.length === 0) risks.push(cat.initialFeedback);
  for (const r of ai?.extraReasoning ?? []) {
    if (r?.label && r?.why && reasoning.length < 9)
      reasoning.push({ label: String(r.label).slice(0, 40), value: String(r.value ?? "").slice(0, 60), why: String(r.why).slice(0, 300) });
  }

  const margin = marketPrice - costStack.total;
  const analysis: CustomAnalysis = {
    demandWeekly,
    marketCap,
    supplyCapacity,
    leadTimeDays,
    marketPrice,
    elasticity: round2(elasticity),
    fixedWeeklyCost,
    taxRate: city.taxRate,
    wasteRate: round2(wasteRate),
    risks: risks.slice(0, 5),
    reasoning,
    feedback: (ai?.feedback ? String(ai.feedback).slice(0, 400) : cat.initialFeedback),
    aiPowered: !!ai,
  };
  return {
    category: cat,
    bannerUrl: bannerFor(cat.imageKeyword || idea).bannerUrl,
    basePrice: marketPrice,
    costStack,
    unitCost: costStack.total,
    marginPct: marketPrice > 0 ? Math.round((margin / marketPrice) * 100) : 0,
    baseDemand: demandWeekly,
    marketCap,
    fixedWeeklyCost,
    taxRate: city.taxRate,
    elasticity: analysis.elasticity,
    wasteRate: analysis.wasteRate,
    breakEvenUnits: margin > 0 ? Math.ceil((fixedWeeklyCost + 50) / margin) : null,
    analysis,
  };
}
