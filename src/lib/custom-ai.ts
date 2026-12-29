import { askGeminiJson } from "./gemini";
import { analyzeCustom, type AiFactors, type CustomEstimate } from "./custom";
import { cityById } from "./economics";
import type { CombinedEffects } from "./branching";
import type { CustomBusinessInput, Difficulty, Scenario } from "./types";

/**
 * Server-side: Gemini reads the user's own free-form business description
 * and estimates demand/supply/price factors with reasoning. Every factor is
 * clamped inside analyzeCustom and unit cost is NEVER AI-set, so a
 * hallucinated number cannot break the economics. No key -> heuristic.
 */
export async function analyzeCustomWithAi(
  input: CustomBusinessInput,
  cityId: string,
  difficulty: Difficulty,
  scenario: Scenario,
  effects?: CombinedEffects,
): Promise<CustomEstimate> {
  const city = cityById(cityId);
  const ai = await askGeminiJson<AiFactors>(
    `You are a blunt, realistic startup economist. A teenager described THEIR OWN business. Estimate realistic factors (multipliers vs a typical new solo business in this category) as strict JSON:
- demandFactor (0.5-1.8: reachable weekly buyers vs typical; small niche/audience = low, existing audience/online reach = high)
- priceFactor (0.6-1.7: realistic market price vs typical category price in this city)
- elasticity (1.1 necessities to 2.2 impulse/luxury)
- capacityFactor (0.5-2: how much their sourcing/hours limit or expand weekly supply)
- leadTimeDays (0-21: days from order/making to sellable)
- risks (array of up to 3 short blunt risk strings specific to THIS description)
- feedback (2 blunt sentences critiquing this exact idea's economics)
- extraReasoning (array of up to 2 {label, value, why} explaining a demand or supply judgment in plain words)
Do NOT include any cost figures — costs are derived separately.
City: ${city.label}, ${city.country}
What they sell: ${input.sell}
Who buys: ${input.buyers}
Where/how they sell: ${input.whereHow}
Their price guess (may be wrong): ${input.priceGuess ?? "none"}
How they make/source it: ${input.sourcing}
Hours per week they can spend: ${input.hoursPerWeek}
Starting situation: ${input.startingSituation}`,
  );
  return analyzeCustom(input, cityId, difficulty, scenario, effects, ai);
}

export function sanitizeCustom(raw: unknown): CustomBusinessInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);
  const sell = str(r.sell);
  if (!sell) return null;
  const priceGuess = Number(r.priceGuess);
  return {
    sell,
    buyers: str(r.buyers),
    whereHow: str(r.whereHow),
    priceGuess: Number.isFinite(priceGuess) && priceGuess > 0 ? Math.min(priceGuess, 100000) : undefined,
    sourcing: str(r.sourcing),
    hoursPerWeek: Math.min(80, Math.max(1, Number(r.hoursPerWeek) || 10)),
    startingSituation: str(r.startingSituation, 500),
  };
}
