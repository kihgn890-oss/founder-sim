import { NextResponse } from "next/server";
import { askGeminiJson } from "@/lib/gemini";
import { mentorHeuristic } from "@/lib/features";
import type { CompanyState } from "@/lib/types";

export async function POST(req: Request) {
  const { state, question } = (await req.json()) as { state: CompanyState; question: string };
  if (!state || !question) return NextResponse.json({ error: "Missing state/question" }, { status: 400 });
  const ai = await askGeminiJson<{ answer: string }>(
    `You are a blunt startup mentor inside a business simulator. Answer in 2-4 short sentences using ONLY these numbers, no invented figures. Company ${state.name}, idea ${state.idea}, week ${state.week}/12, cash $${state.cash}, debt $${state.debt}, price $${state.price}, rival $${state.competitorPrice}, locked unit cost $${state.unitCost}, base demand ${state.baseDemand}/wk cap ${state.marketCap}, elasticity ${state.elasticity}, rating ${state.rating}, fixed $${state.fixedCostWeekly}/wk, tax ${(state.taxRate * 100).toFixed(0)}%. Last week: ${JSON.stringify(state.history[state.history.length - 1] ?? null)}. Question: ${question}. Return JSON {"answer": "..."}`,
  );
  return NextResponse.json({
    answer: ai?.answer?.slice(0, 1200) || mentorHeuristic(state, question),
    aiPowered: Boolean(ai?.answer),
  });
}
