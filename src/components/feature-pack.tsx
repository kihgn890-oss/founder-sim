"use client";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, Bell, Copy, Download, Flag, MessageCircle, Newspaper, Save, Share2, Star, Swords, Target } from "lucide-react";
import { achievements, alerts, goals, L, mentorHeuristic, newsFeed, reviews, rivals, shareText, survivalVerdict, whatIf, type Currency, type Lang } from "@/lib/features";
import type { CompanyState } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const PROFIT = "#10B981", LOSS = "#F43F5E";
export interface SavedCompany { id: string; savedAt: string; state: CompanyState }
export const loadCompanies = (): SavedCompany[] => { try { return JSON.parse(localStorage.getItem("venturesim-companies") || "[]"); } catch { return []; } };

export type FeatureSection = "market" | "customers" | "goals" | "compare";
export function FeaturePack({ state, initial, lang, fmt, onLoad, section }: {
  state: CompanyState; initial: CompanyState | null; lang: Lang;
  fmt: (n: number) => string; onLoad: (s: CompanyState) => void; section: FeatureSection;
}) {
  const show = (...xs: FeatureSection[]) => xs.includes(section);
  const t = L[lang];
  const [scale, setScale] = useState(0.9);
  const [chat, setChat] = useState<{ role: string; text: string }[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [saves, setSaves] = useState<SavedCompany[]>(() => loadCompanies());
  const [note, setNote] = useState("");
  const last = state.history[state.history.length - 1];
  const wi = useMemo(() => (initial && state.history.length ? whatIf(initial, state, scale) : null), [initial, state, scale]);
  const dsData = state.history.map((w) => ({ week: `W${w.week}`, demand: w.demand, sold: w.unitsSold, supply: w.stockOrder + Math.max(0, w.inventoryAfter + w.wasteUnits + w.unitsSold - w.stockOrder) }));
  const wf = last ? [
    { name: "Revenue", v: last.revenue }, { name: "COGS+waste", v: -last.cogs },
    { name: "Marketing", v: -last.marketingSpend }, { name: "Fixed", v: -last.fixedCosts },
    { name: "Interest", v: -last.interestPaid }, { name: "Tax", v: -last.taxPaid }, { name: "Net", v: last.netProfit },
  ] : [];

  async function ask() {
    if (!q.trim()) return;
    const question = q; setQ(""); setBusy(true);
    setChat((c) => [...c, { role: "You", text: question }]);
    try {
      const res = await fetch("/api/mentor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state, question }) });
      const d = await res.json();
      setChat((c) => [...c, { role: d.aiPowered ? "Mentor AI" : "Mentor", text: d.answer || mentorHeuristic(state, question) }]);
    } catch { setChat((c) => [...c, { role: "Mentor", text: mentorHeuristic(state, question) }]); }
    setBusy(false);
  }
  function saveCompany() {
    const entry: SavedCompany = { id: `${Date.now()}`, savedAt: new Date().toISOString().slice(0, 10), state };
    const next = [entry, ...saves].slice(0, 10);
    setSaves(next); try { localStorage.setItem("venturesim-companies", JSON.stringify(next)); } catch { /* ignore */ }
    setNote(`Saved ${state.name} (week ${Math.min(state.week, 12)}).`);
  }
  function shareCard() {
    const c = document.createElement("canvas"); c.width = 1200; c.height = 630;
    const x = c.getContext("2d"); if (!x) return;
    x.fillStyle = "#09090B"; x.fillRect(0, 0, 1200, 630);
    x.fillStyle = "#18181B"; x.fillRect(60, 60, 1080, 510);
    x.strokeStyle = "#27272A"; x.strokeRect(60, 60, 1080, 510);
    x.fillStyle = "#FAFAFA"; x.font = "bold 56px sans-serif"; x.fillText(state.name.slice(0, 28), 100, 160);
    x.font = "30px sans-serif"; x.fillStyle = "#A1A1AA";
    shareText(state).split("\n").slice(1).forEach((line, i) => x.fillText(line.slice(0, 62), 100, 230 + i * 52));
    x.fillStyle = state.isBankrupt ? LOSS : PROFIT; x.font = "bold 34px sans-serif";
    x.fillText(state.isBankrupt ? "BANKRUPT" : "12-WEEK RESULT", 100, 540);
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `${state.name.replace(/\s+/g, "-")}-result.png`; a.click();
  }
  const board = [...saves.map((s) => ({ name: s.state.name, cash: s.state.cash - s.state.debt, roi: ((s.state.cash - s.state.debt - s.state.startingCash) / s.state.startingCash) * 100, you: false })),
    { name: `${state.name} (you)`, cash: state.cash - state.debt, roi: ((state.cash - state.debt - state.startingCash) / state.startingCash) * 100, you: true }]
    .sort((a, b) => b.roi - a.roi);

  const panel = "border-[#27272A] bg-[#18181B]";
  const head = "mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-50";
  const verdict = survivalVerdict(state);
  return (
    <section className="mt-3 grid gap-3 lg:grid-cols-3">
      <Card className={panel + (show("goals","market") ? " lg:col-span-3" : " hidden")}><CardContent className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="num text-5xl font-bold" style={{ color: verdict.probability >= 50 ? PROFIT : verdict.probability >= 32 ? "#F59E0B" : LOSS }}>{verdict.probability}%</div>
          <div className="min-w-56 flex-1">
            <h3 className="text-base font-semibold text-zinc-50">🧭 {t.verdict}: {verdict.label}</h3>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#27272A]"><div className="h-full rounded-full transition-all" style={{ width: `${verdict.probability}%`, background: verdict.probability >= 50 ? PROFIT : verdict.probability >= 32 ? "#F59E0B" : LOSS }} /></div>
            <p className="mt-1 text-xs text-zinc-400">Updated weekly from margin, break-even vs demand, runway, debt, waste, rating and track record. Most small businesses barely break even — profit must be earned.</p>
          </div>
        </div>
        <ul className="mt-4 grid gap-1.5 text-sm text-zinc-300 md:grid-cols-2">
          {verdict.reasons.map((r) => <li key={r}>· {r}</li>)}
        </ul>
      </CardContent></Card>
      <Card className={panel + (show("market") ? "" : " hidden")}> <CardContent className="p-4">
        <h3 className={head}><Newspaper size={15} /> {t.news}</h3>
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {newsFeed(state).map((n, i) => (
            <div key={i} className="rounded-lg bg-[#09090B] p-3 text-sm">
              <div className="flex justify-between gap-2"><b className="text-zinc-50">{n.headline}</b><span className="num text-xs" style={{ color: n.tone === "up" ? PROFIT : n.tone === "down" ? LOSS : "#A1A1AA" }}>W{n.week}</span></div>
              <p className="mt-1 text-zinc-400">{n.detail}</p><p className="num mt-1 text-xs text-zinc-400">{n.impact}</p>
            </div>))}
        </div>
      </CardContent></Card>

      <Card className={panel + (show("market","customers") ? "" : " hidden")}> <CardContent className="p-4">
        <h3 className={head}><Swords size={15} /> {t.rivals}</h3>
        <div className="space-y-2">{rivals(state).map((r) => (
          <div key={r.name} className="rounded-lg bg-[#09090B] p-3 text-sm">
            <div className="flex justify-between"><b className="text-zinc-50">{r.name}</b><span className="num text-zinc-50">{fmt(r.price)}</span></div>
            <p className="text-zinc-400">{r.move} · {r.threat}</p>
          </div>))}
          <p className="num text-xs text-zinc-400">You: {fmt(state.price)} · market {fmt(state.basePrice)}</p>
        </div>
        <h3 className={`${head} mt-5`}><Star size={15} /> {t.reviews} · {state.rating.toFixed(1)}/5</h3>
        <div className="space-y-2">{reviews(state).map((r, i) => (
          <div key={i} className="rounded-lg bg-[#09090B] p-3 text-sm">
            <span style={{ color: "#F59E0B" }}>{"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)}</span>
            <p className="mt-1 text-zinc-300">“{r.text}” <span className="num text-xs text-zinc-400">W{r.week}</span></p>
          </div>))}
        </div>
      </CardContent></Card>

      <Card className={panel + (show("market","goals") ? "" : " hidden")}> <CardContent className="p-4">
        <h3 className={head}><Bell size={15} /> {t.alerts}</h3>
        <div className="space-y-2">{alerts(state).map((a, i) => (
          <p key={i} className="rounded-lg bg-[#09090B] p-3 text-sm" style={{ color: a.level === "danger" ? LOSS : a.level === "warn" ? "#F59E0B" : a.level === "good" ? PROFIT : "#D4D4D8" }}>{a.text}</p>))}
        </div>
        <h3 className={`${head} mt-5`}><Target size={15} /> {t.goals}</h3>
        <div className="space-y-3">{goals(state).map((g) => (
          <div key={g.label} className="text-sm">
            <div className="flex justify-between"><span className="text-zinc-300">{g.done ? "✓ " : ""}{g.label}</span><span className="num text-zinc-400">{g.target}</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#27272A]"><div className="h-full rounded-full" style={{ width: `${g.progress}%`, background: g.done ? PROFIT : "#FAFAFA" }} /></div>
          </div>))}
        </div>
      </CardContent></Card>

      <Card className={panel + (show("compare") ? "" : " hidden")}> <CardContent className="p-4">
        <h3 className={head}>{t.charts}</h3>
        <div className="h-48">{dsData.length ? (
          <ResponsiveContainer width="100%" height="100%"><LineChart data={dsData}>
            <CartesianGrid stroke="#27272A" strokeDasharray="3 3" /><XAxis dataKey="week" stroke="#71717A" fontSize={12} /><YAxis stroke="#71717A" fontSize={12} />
            <Tooltip contentStyle={{ background: "#18181B", border: "1px solid #27272A", color: "#FAFAFA" }} />
            <Line type="monotone" dataKey="demand" stroke="#FAFAFA" strokeWidth={2} />
            <Line type="monotone" dataKey="sold" stroke={PROFIT} strokeWidth={2} />
            <Line type="monotone" dataKey="supply" stroke="#F59E0B" strokeWidth={2} />
          </LineChart></ResponsiveContainer>
        ) : <p className="text-sm text-zinc-400">Execute Week 1 to chart demand, sold, supply.</p>}</div>
        <h3 className={`${head} mt-4`}>{t.waterfall}{last ? ` · W${last.week}` : ""}</h3>
        <div className="h-48">{wf.length ? (
          <ResponsiveContainer width="100%" height="100%"><BarChart data={wf}>
            <CartesianGrid stroke="#27272A" strokeDasharray="3 3" /><XAxis dataKey="name" stroke="#71717A" fontSize={10} interval={0} angle={-18} textAnchor="end" height={48} /><YAxis stroke="#71717A" fontSize={12} />
            <Tooltip contentStyle={{ background: "#18181B", border: "1px solid #27272A", color: "#FAFAFA" }} />
            <Bar dataKey="v" radius={[3, 3, 0, 0]}>{wf.map((d) => <Cell key={d.name} fill={d.v >= 0 ? PROFIT : LOSS} />)}</Bar>
          </BarChart></ResponsiveContainer>
        ) : <p className="text-sm text-zinc-400">Margin waterfall appears after Week 1.</p>}</div>
      </CardContent></Card>

      <Card className={panel + (show("goals","compare") ? "" : " hidden")}> <CardContent className="p-4">
        <h3 className={head}><Award size={15} /> {t.badges}</h3>
        <div className="flex flex-wrap gap-2">{achievements(state).map((b) => (
          <Badge key={b.id} title={b.desc} className={b.earned ? "" : "opacity-35"} style={b.earned ? { background: PROFIT, color: "#09090B" } : undefined} variant={b.earned ? "default" : "outline"}>
            {b.earned ? "🏆 " : "🔒 "}{b.label}
          </Badge>))}
        </div>
        <h3 className={`${head} mt-5`}><Flag size={15} /> {t.whatif}</h3>
        <p className="text-sm text-zinc-400">Replay your played weeks with every price ×{scale.toFixed(2)}.</p>
        <input aria-label="What-if price scale" type="range" min={0.6} max={1.6} step={0.05} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="mt-2 w-full accent-emerald-500" />
        {wi ? <div className="num mt-2 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-[#09090B] p-3">Actual<br /><b className="text-zinc-50">{fmt(state.cash - state.debt)}</b> net</div>
          <div className="rounded-lg bg-[#09090B] p-3">What-if {wi.bankrupt ? "💀" : ""}<br /><b style={{ color: wi.cash - wi.debt >= state.cash - state.debt ? PROFIT : LOSS }}>{fmt(wi.cash - wi.debt)}</b> net</div>
        </div> : <p className="mt-2 text-sm text-zinc-400">Play a week first — then compare a different price path.</p>}
        <h3 className={`${head} mt-5`}><Share2 size={15} /> {t.share}</h3>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="border-[#27272A]" onClick={() => { navigator.clipboard?.writeText(shareText(state)); setNote("Result text copied."); }}><Copy size={14} /> Copy text</Button>
          <Button size="sm" variant="outline" className="border-[#27272A]" onClick={shareCard}><Download size={14} /> Result card PNG</Button>
        </div>
      </CardContent></Card>

      <Card className={panel + (show("customers","compare") ? "" : " hidden")}> <CardContent className="flex h-full flex-col p-4">
        <h3 className={head}><MessageCircle size={15} /> {t.mentor}</h3>
        <div className="max-h-56 flex-1 space-y-2 overflow-y-auto">
          {!chat.length && <p className="text-sm text-zinc-400">Ask: “Should I raise price?” “Loan or not?” “Why waste?”</p>}
          {chat.map((m, i) => <div key={i} className="rounded-lg bg-[#09090B] p-3 text-sm"><b className="text-zinc-50">{m.role}: </b><span className="text-zinc-300">{m.text}</span></div>)}
        </div>
        <div className="mt-3 flex gap-2">
          <input aria-label="Ask the mentor" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} placeholder="Ask the mentor…"
            className="min-w-0 flex-1 rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm text-zinc-50 outline-none placeholder:text-zinc-400" />
          <Button size="sm" onClick={ask} disabled={busy}>{busy ? "…" : "Ask"}</Button>
        </div>
        <h3 className={`${head} mt-5`}><Save size={15} /> {t.saves} · {t.board}</h3>
        <Button size="sm" variant="outline" className="border-[#27272A]" onClick={saveCompany}><Save size={14} /> Save this company</Button>
        {note && <p className="mt-2 text-xs" style={{ color: PROFIT }}>{note}</p>}
        <div className="mt-3 space-y-1.5 text-sm">
          {board.map((r, i) => (
            <div key={i} className="num flex justify-between rounded-lg bg-[#09090B] px-3 py-2">
              <span className={r.you ? "font-semibold text-zinc-50" : "text-zinc-300"}>{i + 1}. {r.name}</span>
              <span style={{ color: r.roi >= 0 ? PROFIT : LOSS }}>{r.roi >= 0 ? "+" : ""}{r.roi.toFixed(1)}% · {fmt(r.cash)}</span>
            </div>))}
        </div>
        {saves.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{saves.map((s) => (
          <button key={s.id} onClick={() => onLoad(s.state)} className="cursor-pointer rounded-full border border-[#27272A] px-3 py-1 text-xs text-zinc-300 hover:border-zinc-500">
            Load {s.state.name} · W{Math.min(s.state.week, 12)}
          </button>))}
        </div>}
      </CardContent></Card>
    </section>
  );
}

export function SettingsBar({ currency, setCurrency, lang, setLang, onTutorial }: {
  currency: Currency; setCurrency: (c: Currency) => void; lang: Lang; setLang: (l: Lang) => void; onTutorial: () => void;
}) {
  const btn = (on: boolean) => `cursor-pointer rounded-md px-2.5 py-1 text-xs ${on ? "bg-zinc-50 font-semibold text-zinc-950" : "text-zinc-300 hover:text-zinc-50"}`;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
      <span>{L[lang].settings}:</span>
      <span className="flex rounded-lg border border-[#27272A] p-0.5">
        <button aria-pressed={currency === "USD"} className={btn(currency === "USD")} onClick={() => setCurrency("USD")}>USD $</button>
        <button aria-pressed={currency === "MXN"} className={btn(currency === "MXN")} onClick={() => setCurrency("MXN")}>MXN $</button>
      </span>
      <span className="flex rounded-lg border border-[#27272A] p-0.5">
        {(["EN", "ES", "KO"] as Lang[]).map((l) => <button key={l} aria-pressed={lang === l} className={btn(lang === l)} onClick={() => setLang(l)}>{l}</button>)}
      </span>
      <button className="cursor-pointer rounded-lg border border-[#27272A] px-2.5 py-1.5 text-zinc-200 hover:border-zinc-500" onClick={onTutorial}>🎓 {L[lang].tutorial}</button>
    </div>
  );
}

export function TutorialTour({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: Lang }) {
  const [step, setStep] = useState(0);
  if (!open) return null;
  const steps = [
    ["1 · Your idea, real numbers", "Describe your business or build it your way. Demand, supply, market price and locked cost are calculated — you never invent cheap costs."],
    ["2 · Branching + card", "Pick platform, supplier, product… then design your business card and allocate your starting money ($1,000 default, or your real money)."],
    ["3 · Weekly decisions", "Price, batch, marketing. Watch the pre-flight calculator: break-even, expected demand, waste warnings."],
    ["4 · Bank tab", "Loans, credit score, ledger. Debt compounds weekly — borrow only what sells fast."],
    ["5 · News, rivals, mentor", "Market news, competitor moves, reviews, alerts, goals, badges and mentor chat update every week. What-if replays your season at another price."],
    ["6 · Survive 12 weeks", "Taxes, waste and rivals run every week. Share your result card at the end."],
  ];
  const s = steps[Math.min(step, steps.length - 1)];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-label={L[lang].tutorial}>
      <div className="w-full max-w-md rounded-2xl border border-[#27272A] bg-[#18181B] p-6">
        <div className="num text-xs text-zinc-400">{step + 1} / {steps.length}</div>
        <h3 className="mt-2 text-lg font-semibold text-zinc-50">{s[0]}</h3>
        <p className="mt-2 text-sm text-zinc-300">{s[1]}</p>
        <div className="mt-5 flex justify-between">
          <Button variant="outline" className="border-[#27272A]" onClick={onClose}>Skip</Button>
          <Button onClick={() => (step >= steps.length - 1 ? onClose() : setStep(step + 1))}>
            {step >= steps.length - 1 ? "Start playing" : "Next →"}
          </Button>
        </div>
      </div>
    </div>
  );
}
