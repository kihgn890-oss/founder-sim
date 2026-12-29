import { fallbackEvent, simulateWeek } from "@/lib/engine";
import { askGeminiJson } from "@/lib/gemini";
import type { CompanyState, MarketEvent, WeeklyDecision } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    state?: CompanyState;
    decision?: WeeklyDecision;
  };
  const { state, decision } = body;
  if (!state || !decision || state.week > state.maxWeeks || state.isBankrupt) {
    return Response.json({ error: "Season is over or state missing." }, { status: 400 });
  }

  // Gemini invents the week's market event; the math stays deterministic.
  const aiEvent = await askGeminiJson<MarketEvent>(
    `Business simulator. Business: ${state.name} selling ${state.product} to
${state.targetCustomer} via ${state.channel}. Week ${state.week} of 12.
Cash $${state.cash}, rating ${state.rating}/5, last week profit ${
      state.history.at(-1)?.netProfit ?? "n/a"
    }.
Invent ONE realistic market event for this week (school calendar, weather,
competitor, trend, supplier). Return ONLY JSON: title (short), description
(one plain sentence a teenager understands), demandModifier (0.7-1.4,
1 = normal week).`,
  );
  const event: MarketEvent =
    aiEvent && Number.isFinite(aiEvent.demandModifier)
      ? {
          title: String(aiEvent.title).slice(0, 80),
          description: String(aiEvent.description).slice(0, 240),
          demandModifier: Math.min(1.4, Math.max(0.7, aiEvent.demandModifier)),
        }
      : fallbackEvent(state.week);

  const { state: nextState, result } = simulateWeek(state, decision, event);
  return Response.json({ state: nextState, result, aiPowered: aiEvent !== null });
}
