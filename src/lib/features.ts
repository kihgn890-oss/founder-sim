import { fallbackEvent, simulateWeek } from "./engine.ts";
import type { CompanyState, WeekResult } from "./types.ts";

export type Currency = "USD" | "MXN";
export type Lang = "EN" | "ES" | "KO";
export const MXN_RATE = 17.5; // display-only approx; engine stays USD

export const L: Record<Lang, Record<string, string>> = {
  EN: { command: "Command Center", bank: "Bank", news: "Market news", rivals: "Competitor tracker", reviews: "Customer reviews", badges: "Achievements", goals: "Season goals", whatif: "What-if compare", charts: "Demand vs supply", waterfall: "Margin waterfall", alerts: "Alerts", mentor: "Mentor chat", saves: "Saved companies", board: "Leaderboard", share: "Share result", settings: "Settings", tutorial: "Tutorial", market: "Market", customers: "Customers", goalsTab: "Goals", compare: "Compare", verdict: "Survival verdict" },
  ES: { command: "Centro de mando", bank: "Banco", news: "Noticias del mercado", rivals: "Competencia", reviews: "Reseñas", badges: "Logros", goals: "Metas", whatif: "Comparar escenarios", charts: "Demanda vs oferta", waterfall: "Cascada de margen", alerts: "Alertas", mentor: "Mentor", saves: "Empresas guardadas", board: "Clasificación", share: "Compartir", settings: "Ajustes", tutorial: "Tutorial", market: "Mercado", customers: "Clientes", goalsTab: "Metas", compare: "Comparar", verdict: "Veredicto de supervivencia" },
  KO: { command: "커맨드 센터", bank: "은행", news: "시장 뉴스", rivals: "경쟁사 추적", reviews: "고객 리뷰", badges: "업적", goals: "시즌 목표", whatif: "가정 비교", charts: "수요 vs 공급", waterfall: "마진 워터폴", alerts: "알림", mentor: "멘토 채팅", saves: "저장된 회사", board: "리더보드", share: "결과 공유", settings: "설정", tutorial: "튜토리얼", market: "시장", customers: "고객", goalsTab: "목표", compare: "비교", verdict: "생존 판정" },
};

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); };
const pick = <T,>(arr: readonly T[], seed: string): T => arr[hash(seed) % arr.length];

export interface NewsItem { week: number; headline: string; detail: string; impact: string; tone: "up" | "down" | "flat" }
export function newsFeed(state: CompanyState): NewsItem[] {
  const items: NewsItem[] = state.history.map((w) => ({
    week: w.week,
    headline: w.eventTitle,
    detail: w.eventDescription,
    impact: w.demand >= state.baseDemand ? `Demand ${w.demand} vs base ${state.baseDemand}` : `Demand fell to ${w.demand} (base ${state.baseDemand})`,
    tone: w.demand >= state.baseDemand ? "up" : "down",
  }));
  if (!state.isBankrupt && state.week <= state.maxWeeks) {
    const ev = fallbackEvent(state.week);
    items.push({ week: state.week, headline: `Next week watch: ${ev.title}`, detail: ev.description, impact: `Expected demand ×${ev.demandModifier.toFixed(2)}`, tone: ev.demandModifier >= 1 ? "up" : "down" });
  }
  const extra = [
    ["Local spending index steady", "Households guard cash; value beats hype."],
    ["Rent chatter rises downtown", "Landlords test higher prices — fixed costs matter."],
    ["Students hunt side income", "More micro-sellers enter your category."],
    ["Payment fees in focus", "Small margins die by a thousand fees."],
  ] as const;
  const e = pick(extra, state.name + state.week);
  items.push({ week: state.week, headline: e[0], detail: e[1], impact: "Background pressure — watch margin", tone: "flat" });
  return items.reverse();
}

export interface Rival { name: string; price: number; move: string; threat: string }
export function rivals(state: CompanyState): Rival[] {
  const last = state.history[state.history.length - 1];
  const move = !last ? "Holding price" : last.competitorPrice < state.basePrice ? "Undercutting you" : "Matching market";
  return [
    { name: "Main rival", price: state.competitorPrice, move, threat: state.price > state.competitorPrice * 1.2 ? "High — you look expensive" : "Manageable" },
    { name: "Budget copycat", price: Math.round(state.basePrice * 0.82 * 100) / 100, move: pick(["Flash sale Friday", "Bundle deal", "Free delivery week"], state.name), threat: "Steals price-sensitive buyers" },
    { name: "Premium brand", price: Math.round(state.basePrice * 1.35 * 100) / 100, move: pick(["New packaging", "Influencer push", "Loyalty program"], state.name + "p"), threat: "Steals status buyers" },
  ];
}

export interface Review { stars: number; text: string; week: number }
export function reviews(state: CompanyState): Review[] {
  if (!state.history.length) return [{ stars: Math.round(state.rating), text: "No sales yet — first reviews land after Week 1.", week: 0 }];
  return state.history.slice(-4).reverse().map((w) => {
    const stars = Math.max(1, Math.min(5, Math.round(w.rating)));
    const text = w.stockouts > 5 ? "Wanted to buy, sold out. Frustrating."
      : w.price > state.competitorPrice * 1.3 ? "Good, but rivals are cheaper."
      : w.wasteUnits > w.unitsSold ? "Quality felt rushed this week."
      : w.netProfit > 0 ? "Fair price, would buy again."
      : pick(["Decent, nothing special.", "Okay for the price.", "Will check rivals next time."], state.name + w.week);
    return { stars, text, week: w.week };
  });
}

export interface BadgeDef { id: string; label: string; desc: string; earned: boolean }
export function achievements(state: CompanyState): BadgeDef[] {
  const h = state.history;
  const profit = h.reduce((s, w) => s + w.netProfit, 0);
  return [
    { id: "first-sale", label: "First Sale", desc: "Sell your first unit", earned: h.some((w) => w.unitsSold > 0) },
    { id: "profit-week", label: "Profitable Week", desc: "Net profit > $0 in a week", earned: h.some((w) => w.netProfit > 0) },
    { id: "streak", label: "3-Week Streak", desc: "3 profitable weeks in a row", earned: h.some((_, i) => i >= 2 && h[i].netProfit > 0 && h[i - 1].netProfit > 0 && h[i - 2].netProfit > 0) },
    { id: "no-waste", label: "Zero Waste", desc: "A week with no waste", earned: h.some((w) => w.unitsSold > 0 && w.wasteUnits === 0) },
    { id: "debt-free", label: "Debt-Free", desc: "Profit with zero debt", earned: state.debt === 0 && profit > 0 },
    { id: "loved", label: "Crowd Favorite", desc: "Rating 4.5+", earned: state.rating >= 4.5 },
    { id: "double", label: "Double Up", desc: "Net worth 2× starting capital", earned: state.cash - state.debt >= state.startingCash * 2 },
    { id: "survivor", label: "Survivor", desc: "Finish 12 weeks alive", earned: state.week > state.maxWeeks && !state.isBankrupt },
  ];
}

export interface Goal { label: string; target: string; progress: number; done: boolean }
export function goals(state: CompanyState): Goal[] {
  const profit = state.history.reduce((s, w) => s + w.netProfit, 0);
  const g = (label: string, cur: number, target: number, fmt: (n: number) => string): Goal => ({
    label, target: `${fmt(cur)} / ${fmt(target)}`, progress: Math.max(0, Math.min(100, (cur / target) * 100)), done: cur >= target,
  });
  return [
    g("Season profit", profit, state.startingCash * 0.5, (n) => `$${Math.round(n)}`),
    g("Customers served", state.customersTotal, state.baseDemand * 6, (n) => `${Math.round(n)}`),
    g("Cash buffer", state.cash, state.fixedCostWeekly * 4, (n) => `$${Math.round(n)}`),
    g("Rating", state.rating, 4.5, (n) => n.toFixed(1)),
    g("Weeks survived", state.history.length, state.maxWeeks, (n) => `${Math.round(n)}`),
  ];
}

export interface Alert { level: "danger" | "warn" | "good" | "info"; text: string }
export function alerts(state: CompanyState): Alert[] {
  const out: Alert[] = [];
  const last = state.history[state.history.length - 1];
  if (state.isBankrupt) out.push({ level: "danger", text: "Bankrupt — cash and credit exhausted." });
  if (state.debt > state.cash) out.push({ level: "danger", text: "Debt exceeds cash. Interest compounds weekly." });
  if (state.cash < state.fixedCostWeekly * 2 && !state.isBankrupt) out.push({ level: "warn", text: "Runway under 2 weeks of fixed costs." });
  if (last?.stockouts) out.push({ level: "warn", text: `${last.stockouts} stockouts last week — lost sales.` });
  if (last && last.wasteCost > last.revenue * 0.25) out.push({ level: "warn", text: `Waste burned $${last.wasteCost.toFixed(0)} last week.` });
  if (state.price > state.competitorPrice * 1.3) out.push({ level: "warn", text: "Your price is 30%+ above rivals — demand will collapse." });
  if (last && last.netProfit > 0) out.push({ level: "good", text: `Profitable week: +$${last.netProfit.toFixed(0)}. Repeat what worked, change one thing.` });
  if (state.week >= 10 && state.inventory > state.baseDemand) out.push({ level: "info", text: "Endgame: stop building inventory, convert stock to cash." });
  if (!out.length) out.push({ level: "info", text: "No alerts. Price near rival, batch near demand." });
  return out;
}

/** What-if: replay played weeks from initial snapshot with price scaled. */
export function whatIf(initial: CompanyState, current: CompanyState, priceScale: number): { cash: number; debt: number; profit: number; bankrupt: boolean } {
  let s: CompanyState = JSON.parse(JSON.stringify(initial));
  for (const w of current.history) {
    if (s.isBankrupt) break;
    const r = simulateWeek(s, {
      price: Math.round(w.price * priceScale * 100) / 100,
      stockOrder: w.stockOrder, marketingSpend: w.marketingSpend, marketingChannel: w.marketingChannel,
    }, fallbackEvent(w.week));
    s = r.state;
  }
  return { cash: s.cash, debt: s.debt, profit: s.history.reduce((a, w: WeekResult) => a + w.netProfit, 0), bankrupt: s.isBankrupt };
}

export function mentorHeuristic(state: CompanyState, q: string): string {
  const last = state.history[state.history.length - 1];
  const s = q.toLowerCase();
  if (s.includes("price") || s.includes("가격") || s.includes("precio"))
    return `Rival is $${state.competitorPrice.toFixed(2)}, market $${state.basePrice.toFixed(2)}, your locked cost $${state.unitCost.toFixed(2)}. Elasticity ${state.elasticity.toFixed(1)}: price 10% above rivals and demand falls ~${(state.elasticity * 10).toFixed(0)}%+. Test ±5%, one change at a time.`;
  if (s.includes("loan") || s.includes("debt") || s.includes("대출") || s.includes("deuda"))
    return `Debt $${state.debt.toFixed(0)} at up to 0.5%/week compounds to ~30%/year. Borrow only if the stock it buys sells within 2 weeks at a margin above interest. Cash $${state.cash.toFixed(0)}.`;
  if (s.includes("market") || s.includes("ads") || s.includes("마케팅"))
    return `Marketing saturates: each extra dollar buys fewer buyers, and the market caps at ${state.marketCap}/week. Spend only while a new buyer costs less than margin $${Math.max(0, state.price - state.unitCost).toFixed(2)}.`;
  if (s.includes("waste") || s.includes("stock") || s.includes("재고"))
    return `Batch near expected demand (~${state.baseDemand} base). Unsold units waste ${(state.wasteRate * 100).toFixed(0)}% — overproducing is buying trash with upfront cash.`;
  if (last) return `Week ${last.week}: sold ${last.unitsSold}/${last.demand}, net $${last.netProfit.toFixed(0)}. ${last.lesson} Cash $${state.cash.toFixed(0)}, debt $${state.debt.toFixed(0)}, rating ${state.rating.toFixed(1)}.`;
  return `Start at market price $${state.basePrice.toFixed(2)}, batch ~${state.baseDemand}, marketing $50. Your cost is locked at $${state.unitCost.toFixed(2)} — margin must cover fixed $${state.fixedCostWeekly.toFixed(0)}/wk plus tax ${(state.taxRate * 100).toFixed(0)}%.`;
}

export function shareText(state: CompanyState): string {
  const roi = ((state.cash - state.debt - state.startingCash) / state.startingCash) * 100;
  return `${state.name} — 12-week business test\nIdea: ${state.idea}\nStarted $${state.startingCash} → cash $${Math.round(state.cash)} (debt $${Math.round(state.debt)}), ROI ${roi >= 0 ? "+" : ""}${roi.toFixed(1)}%${state.isBankrupt ? " 💀 BANKRUPT" : ""}\n${state.customersTotal} customers · rating ${state.rating.toFixed(1)}/5\nReal costs, real taxes, real bankruptcy.`;
}

export interface SurvivalVerdict { probability: number; label: string; reasons: string[] }
export function survivalVerdict(state: CompanyState): SurvivalVerdict {
  const h = state.history;
  const margin = state.basePrice > 0 ? (state.basePrice - state.unitCost) / state.basePrice : 0;
  const be = margin > 0 ? (state.fixedCostWeekly + 50) / (state.basePrice - state.unitCost) : 999;
  const runway = state.fixedCostWeekly > 0 ? state.cash / state.fixedCostWeekly : 0;
  const profit = h.reduce((a, w) => a + w.netProfit, 0);
  const wasteRatio = h.length ? h.reduce((a, w) => a + w.wasteCost, 0) / Math.max(1, h.reduce((a, w) => a + w.revenue, 0)) : 0;
  let p = 38 + margin * 55 + Math.min(14, runway * 1.6) - Math.min(22, (state.debt / Math.max(1, state.startingCash)) * 26)
    + (h.length ? Math.max(-18, Math.min(16, (profit / state.startingCash) * 34)) : 0)
    + (state.rating - 3.5) * 6 - wasteRatio * 34 - Math.max(0, be / Math.max(1, state.baseDemand) - 0.55) * 26;
  if (state.isBankrupt) p = 0;
  p = Math.round(Math.max(2, Math.min(94, p)));
  const reasons = [
    `Margin ${(margin * 100).toFixed(0)}% after locked cost $${state.unitCost.toFixed(2)} — ${margin < 0.3 ? "thin; one bad week erases profit" : margin < 0.5 ? "workable, not comfortable" : "healthy for a small business"}.`,
    `Break-even ~${Math.ceil(be)} sales/week vs base demand ~${state.baseDemand} — ${be > state.baseDemand * 0.8 ? "you must capture most of the market just to not lose" : "reachable if price stays near rivals"}.`,
    `Cash runway ${runway.toFixed(1)} weeks of fixed costs${state.debt > 0 ? `, debt $${Math.round(state.debt)} compounding` : ", no debt"}.`,
    h.length ? `Track record: ${h.filter((w) => w.netProfit > 0).length}/${h.length} profitable weeks, waste ${(wasteRatio * 100).toFixed(0)}% of revenue, rating ${state.rating.toFixed(1)}/5.` : "No trading history yet — verdict is structural, updates every week.",
    `Rival at $${state.competitorPrice.toFixed(2)} caps your price; elasticity ${state.elasticity.toFixed(1)} punishes greed.`,
  ];
  return { probability: p, label: p >= 70 ? "Likely to survive" : p >= 50 ? "Coin-flip — execution decides" : p >= 32 ? "Struggling — fix margin, waste or price" : "Probably dies without changes", reasons };
}
