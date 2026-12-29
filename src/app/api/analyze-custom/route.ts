import { analyzeCustomWithAi, sanitizeCustom } from "@/lib/custom-ai";
import type { Difficulty, Scenario } from "@/lib/types";

/** Live "AI calculates your business" endpoint for Build-it-your-way mode.
 *  Returns demand/supply/price/cost + transparent reasoning. Heuristic
 *  fallback when no Gemini key — same numbers, no account, no payment. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    custom?: unknown;
    cityId?: string;
    difficulty?: Difficulty;
    scenario?: Scenario;
  };
  const custom = sanitizeCustom(body.custom);
  if (!custom) {
    return Response.json({ error: "Tell us what you sell first." }, { status: 400 });
  }
  const difficulty: Difficulty =
    body.difficulty && ["easy", "normal", "hard"].includes(body.difficulty)
      ? body.difficulty
      : "normal";
  const scenario: Scenario =
    body.scenario && ["normal", "recession", "viral", "supplier-shock"].includes(body.scenario)
      ? body.scenario
      : "normal";
  const est = await analyzeCustomWithAi(custom, body.cityId ?? "mexico-city", difficulty, scenario);
  return Response.json({
    analysis: est.analysis,
    estimate: {
      basePrice: est.basePrice,
      unitCost: est.unitCost,
      costStack: est.costStack,
      marginPct: est.marginPct,
      baseDemand: est.baseDemand,
      marketCap: est.marketCap,
      fixedWeeklyCost: est.fixedWeeklyCost,
      taxRate: est.taxRate,
      elasticity: est.elasticity,
      wasteRate: est.wasteRate,
      breakEvenUnits: est.breakEvenUnits,
      bannerUrl: est.bannerUrl,
      categoryName: est.category.name,
    },
  });
}
