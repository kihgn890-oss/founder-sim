"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import {
  CartesianGrid,
  Cell,
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnimatePresence, animate, motion } from "framer-motion";
import {
  AlertTriangle,
  Download,
  FlaskConical,
  Gauge,
  Lock,
  Save,
  CircleHelp,
  Landmark,
  Lightbulb,
  Loader2,
  MapPin,
  Megaphone,
  Package,
  Percent,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import { estimateDemand } from "@/lib/engine";
import { CITIES, DIFFICULTIES, SCENARIOS, cityById, estimateIdea } from "@/lib/economics";
import { CATEGORY_IMAGES } from "@/lib/images";
import type { CompanyState, Difficulty, MarketingChannel, Scenario, WeekResult } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { BankTab } from "@/components/bank-tab";
import { SetupWizard, type SetupState } from "@/components/setup-wizard";
import { categoryFor } from "@/lib/economics";
import { analyzeCustom, composeIdea, EMPTY_CUSTOM, type CustomEstimate } from "@/lib/custom";
import { CustomBuilder } from "@/components/custom-builder";
import type { CustomBusinessInput } from "@/lib/types";
import { defaultSelections } from "@/lib/branching";
import { FeaturePack, SettingsBar, TutorialTour, type FeatureSection } from "@/components/feature-pack";
import { L, MXN_RATE, type Currency, type Lang } from "@/lib/features";

const PROFIT = "#10B981";
const LOSS = "#F43F5E";

let CURRENCY: Currency = "USD";
const money = (n: number) => {
  const v = CURRENCY === "MXN" ? n * MXN_RATE : n;
  return `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}${CURRENCY === "MXN" ? " MXN" : ""}`;
};

function AnimatedMoney({ value, className = "" }: { value: number; className?: string }) {
  const [display, setDisplay] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    const controls = animate(prev.current, value, {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(v),
    });
    prev.current = value;
    return () => controls.stop();
  }, [value]);
  return <span className={`num ${className}`}>{money(Math.round(display * 100) / 100)}</span>;
}

const PRESETS = [
  { label: "Mobile car wash", idea: "Door-to-door eco-friendly waterless car wash service for apartment complexes" },
  { label: "Custom stickers", idea: "I sell custom stickers to students at my school on Instagram, $6 each" },
  { label: "Math tutoring", idea: "I tutor middle schoolers in math after school, $30 per lesson" },
  { label: "Bakery", idea: "I bake cookies and sell them at lunch, $8 a pack" },
  { label: "Sneaker resale", idea: "I resell sneakers I find cheap online, around $95 a pair" },
  { label: "Dropshipping", idea: "I want to do dropshipping, selling products online without holding inventory" },
];

const SHOWCASE = [
  { img: CATEGORY_IMAGES["car wash"], title: "Neighborhood Mobile Detailing", from: 1000, to: 1391, lesson: "Capacity matched to demand" },
  { img: CATEGORY_IMAGES.bakery, title: "Weekend Bakery", from: 1000, to: 1173, lesson: "Waste forecast = profit" },
  { img: CATEGORY_IMAGES.tutoring, title: "After-School Tutoring", from: 1000, to: 2386, lesson: "Hours are the inventory" },
];

const SHOWCASE2 = [
  { img: CATEGORY_IMAGES.coffee, title: "Morning Coffee Stand", from: 1000, to: 457, lesson: "Rent eats volume — this one lost money" },
  { img: CATEGORY_IMAGES.sneakers, title: "Sneaker Resale", from: 1000, to: 2088, lesson: "One wrong size = trapped cash" },
  { img: CATEGORY_IMAGES.stickers, title: "Custom Sticker Shop", from: 1000, to: 786, lesson: "Thin margins punish lazy pricing" },
];

const LEADERBOARD = [
  { rank: 1, name: "GradeUp Tutoring", city: "Seoul", idea: "Math tutoring", roi: "+139%", cash: 2386 },
  { rank: 2, name: "KickFlip Resale", city: "Los Angeles", idea: "Sneaker resale", roi: "+109%", cash: 2088 },
  { rank: 3, name: "AquaShine Mobile", city: "Mexico City", idea: "Mobile car wash", roi: "+39%", cash: 1391 },
  { rank: 4, name: "Crumb & Co.", city: "London", idea: "Bakery", roi: "+17%", cash: 1173 },
  { rank: 5, name: "StickerLab", city: "Tokyo", idea: "Custom stickers", roi: "-21%", cash: 786 },
];

interface SavedRun {
  name: string; city: string; idea: string; difficulty: string; scenario: string;
  finalCash: number; debt: number; roi: number; weeks: number; bankrupt: boolean; savedAt: string;
}

const CHANNELS: { id: MarketingChannel; label: string }[] = [
  { id: "organic", label: "Free posts" },
  { id: "social", label: "Social" },
  { id: "school", label: "Local" },
  { id: "ads", label: "Ads" },
];

function strategyTip(state: CompanyState, last: WeekResult | null): string {
  if (state.debt > state.cash) return "Debt exceeds cash: interest compounds at 0.5%/week. Repay before you expand anything.";
  if (last && last.wasteCost > last.revenue * 0.25) return `Waste burned ${money(last.wasteCost)} last week. Cut the batch toward expected demand (~${state.baseDemand}) before touching price.`;
  if (last && last.stockouts > last.demand * 0.2) return `${last.stockouts} buyers left empty-handed. Raise the batch a little — or raise price slightly to ration demand.`;
  if (state.cash < state.fixedCostWeekly * 2) return "Runway under 2 weeks of fixed costs. Small batches, no big marketing, protect cash.";
  if (last && last.netProfit > 0 && state.week <= 8) return "Profitable. Test one small change at a time: price ±5% OR marketing ±$25 — never both, or you won't know what worked.";
  if (state.week >= 10) return "Endgame: stop building inventory. Unsold stock at week 12 is money you converted into trash.";
  return "Price near the rival, batch near expected demand, marketing only while a buyer costs less than the margin they bring.";
}

export default function Home() {
  const [companyName, setCompanyName] = useState("");
  const [cityId, setCityId] = useState("mexico-city");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [savedRunsOverride, setSavedRuns] = useState<SavedRun[] | null>(null);
  const storedRuns = useSyncExternalStore(
    () => () => {},
    () => { try { return localStorage.getItem("venturesim-runs") || "[]"; } catch { return "[]"; } },
    () => "[]",
  );
  const savedRuns: SavedRun[] = savedRunsOverride ?? (() => { try { return JSON.parse(storedRuns); } catch { return []; } })();
  const [idea, setIdea] = useState("");
  const [state, setState] = useState<CompanyState | null>(null);
  const [last, setLast] = useState<WeekResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [price, setPrice] = useState(10);
  const [stock, setStock] = useState(30);
  const [marketing, setMarketing] = useState(50);
  const [channel, setChannel] = useState<MarketingChannel>("social");
  const [setupStep, setSetupStep] = useState<1 | 2 | 3>(1);
  const [setup, setSetup] = useState<SetupState>({
    selections: {},
    cardStyle: "obsidian",
    cardIcon: "rocket",
    holderName: "",
    allocation: { inventoryPct: 25, marketingPct: 10, equipmentPct: 10, savingsPct: 20 },
  });
  const [dashTab, setDashTab] = useState<"command" | "bank" | FeatureSection>("command");
  const [currency, setCurrencyState] = useState<Currency>("USD");
  const [lang, setLang] = useState<Lang>("EN");
  const [tutorial, setTutorial] = useState(false);
  const [initialState, setInitialState] = useState<CompanyState | null>(null);
  const setCurrency = (c: Currency) => { CURRENCY = c; setCurrencyState(c); };
  const [mode, setMode] = useState<"preset" | "custom">("preset");
  const [custom, setCustom] = useState<CustomBusinessInput>(EMPTY_CUSTOM);
  const [capitalInput, setCapitalInput] = useState("");
  const [aiAnalysis, setAiAnalysis] = useState<CustomEstimate["analysis"] | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState("");
  const [saveNote, setSaveNote] = useState("");

  const seasonOver = state !== null && (state.week > state.maxWeeks || state.isBankrupt);
  const totalProfit = useMemo(
    () => state?.history.reduce((s, w) => s + w.netProfit, 0) ?? 0,
    [state],
  );
  const totalRevenue = useMemo(
    () => state?.history.reduce((s, w) => s + w.revenue, 0) ?? 0,
    [state],
  );
  const netMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  // Pre-flight calculator (live, before Execute)
  const outflow = state ? stock * state.unitCost + marketing + state.fixedCostWeekly : 0;
  const breakEven = price > 0 ? Math.ceil(outflow / price) : null;
  const expectedDemand = state ? estimateDemand(state, price, marketing, channel) : 0;
  const overproduction = state ? stock + state.inventory - expectedDemand : 0;

  const bankHealth: "danger" | "warning" | "healthy" | "neutral" = !state
    ? "neutral"
    : state.debt > state.cash
      ? "danger"
      : state.cash < state.fixedCostWeekly * 2
        ? "warning"
        : totalProfit > 0
          ? "healthy"
          : "neutral";
  const bankClass =
    bankHealth === "danger" ? "bank-danger"
    : bankHealth === "warning" ? "bank-warning"
    : bankHealth === "healthy" ? "bank-healthy" : "";

  const city = cityById(cityId);
  const customEstimate = useMemo(
    () => analyzeCustom(custom, cityId, difficulty, scenario),
    [custom, cityId, difficulty, scenario],
  );
  const estimate = mode === "custom"
    ? customEstimate
    : estimateIdea(idea || "custom stickers", cityId, difficulty, scenario);
  const effectiveIdea = mode === "custom" ? composeIdea(custom) : idea;
  const parsedCapital = Number(capitalInput);
  const startingCapital = capitalInput && Number.isFinite(parsedCapital) && parsedCapital > 0
    ? Math.round(Math.min(100000, Math.max(50, parsedCapital)))
    : DIFFICULTIES[difficulty].startingCash;

  async function aiRecalculate() {
    setAiBusy(true); setAiNote("");
    try {
      const res = await fetch("/api/analyze-custom", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ custom, cityId, difficulty, scenario }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed.");
      setAiAnalysis(data.analysis);
      setAiNote(data.analysis.aiPowered
        ? "AI read your description — reasoning updated below."
        : "Calculated from your description (no AI key connected — same engine, heuristic mode).");
    } catch (e) {
      setAiNote(e instanceof Error ? e.message : "Analysis failed.");
    } finally { setAiBusy(false); }
  }

  function saveRun() {
    if (!state) return;
    const run: SavedRun = {
      name: state.name, city: state.location, idea: state.idea,
      difficulty: state.difficulty, scenario: state.scenario,
      finalCash: state.cash, debt: state.debt,
      roi: Math.round(((state.cash - state.debt - state.startingCash) / state.startingCash) * 1000) / 10,
      weeks: state.history.length, bankrupt: state.isBankrupt,
      savedAt: new Date().toISOString().slice(0, 10),
    };
    const next = [run, ...savedRuns].slice(0, 12);
    setSaveNote(`Saved ${run.name} — compare it on the landing page or Compare tab.`);
    setSavedRuns(next);
    try { localStorage.setItem("venturesim-runs", JSON.stringify(next)); } catch { /* ignore */ }
  }

  function exportReport() {
    if (!state) return;
    const lines = [
      `# ${state.name} — VentureSim report`,
      `Idea: ${state.idea}`,
      `City: ${state.location} · Difficulty: ${state.difficulty} · Scenario: ${state.scenario}`,
      `Unit cost (derived, not chosen): ${money(state.unitCost)} = materials ${money(state.costBreakdown.materials)} + labor ${money(state.costBreakdown.labor)} + packaging ${money(state.costBreakdown.packaging)} + fees ${money(state.costBreakdown.fees)}`,
      `Market price ${money(state.basePrice)} · fixed ${money(state.fixedCostWeekly)}/wk · tax ${(state.taxRate * 100).toFixed(0)}%`,
      "",
      "| Week | Price | Demand | Sold | Revenue | Waste | Tax | Interest | Net | Cash | Debt |",
      "|---|---|---|---|---|---|---|---|---|---|---|",
      ...state.history.map((w) => `| ${w.week} | ${money(w.price)} | ${w.demand} | ${w.unitsSold} | ${money(w.revenue)} | ${money(w.wasteCost)} | ${money(w.taxPaid)} | ${money(w.interestPaid)} | ${money(w.netProfit)} | ${money(w.cashAfter)} | ${money(w.debtAfter)} |`),
      "",
      `Final cash ${money(state.cash)} · debt ${money(state.debt)} · ${state.isBankrupt ? "BANKRUPT" : "survived"}`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${state.name.replace(/\s+/g, "-").toLowerCase()}-report.md`; a.click();
    URL.revokeObjectURL(url);
  }

  async function launch() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/init-company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: effectiveIdea, companyName, cityId, difficulty, scenario,
          custom: mode === "custom" ? custom : undefined,
          startingCapital,
          selections: setup.selections,
          card: { holderName: setup.holderName, style: setup.cardStyle, icon: setup.cardIcon },
          allocation: setup.allocation,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start.");
      setState(data.state);
      setInitialState(JSON.parse(JSON.stringify(data.state)));
      setLast(null);
      setDashTab("command");
      setPrice(data.state.basePrice);
      setStock(Math.max(0, data.state.baseDemand - data.state.inventory));
      setMarketing(50);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function executeWeek() {
    if (!state) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/next-week", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state,
          decision: {
            price, stockOrder: stock, marketingSpend: marketing,
            marketingChannel: channel,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Week failed.");
      setState(data.state);
      setLast(data.result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setState(null);
    setLast(null);
    setError("");
    setSetupStep(1);
    setDashTab("command");
  }

  function continueToSetup() {
    const cat = categoryFor(effectiveIdea);
    setSetup((prev) => ({
      ...prev,
      selections: { ...defaultSelections(cat.key), ...prev.selections },
      holderName: prev.holderName || companyName,
    }));
    setSetupStep(2);
    window.scrollTo({ top: 0 });
  }

  /* ---------------- Landing ---------------- */
  if (!state) {
    return (
      <main className="mx-auto w-full max-w-[1600px] px-5 pb-16 xl:px-10">
        <TutorialTour open={tutorial} onClose={() => setTutorial(false)} lang={lang} />
        <div className="-mx-5 border-b border-[#27272A] bg-zinc-50 px-5 py-2.5 xl:-mx-10 xl:px-10 text-center text-sm font-medium text-zinc-950">
          Do you want to build your own business simulator? Try this one first —
          real costs, real taxes, real bankruptcy.{" "}
          <a href="#launch" className="font-semibold underline underline-offset-2">Test your idea in 12 weeks →</a>
        </div>
        <nav className="flex items-center justify-between py-5">
          <div className="flex items-center gap-2 font-semibold tracking-tight text-zinc-50">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-50 text-zinc-950">
              <TrendingUp size={18} />
            </span>
            VentureSim
          </div>
          <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2 text-sm text-zinc-400">
            <a href="#how" className="hidden hover:text-zinc-50 lg:inline">How It Works</a>
            <a href="#leaderboard" className="hidden hover:text-zinc-50 lg:inline">Leaderboard</a>
            <a href="#methodology" className="hidden hover:text-zinc-50 lg:inline">Methodology</a>
            <a href="#faq" className="hidden hover:text-zinc-50 lg:inline">FAQ</a>
            <SettingsBar currency={currency} setCurrency={setCurrency} lang={lang} setLang={setLang} onTutorial={() => setTutorial(true)} />
            <Badge variant="outline" className="hidden border-[#27272A] text-zinc-300 xl:inline-flex">
              Real Tax Engines · Compound Debt · Elastic Demand
            </Badge>
          </div>
        </nav>

        {setupStep > 1 ? (
          <SetupWizard
            step={setupStep === 3 ? 3 : 2}
            idea={effectiveIdea}
            custom={mode === "custom" ? custom : null}
            startingCapital={startingCapital}
            companyName={companyName}
            cityId={cityId}
            difficulty={difficulty}
            scenario={scenario}
            setup={setup}
            onSetupChange={setSetup}
            onBack={() => setSetupStep(setupStep === 3 ? 2 : 1)}
            onNext={() => { setSetupStep(3); window.scrollTo({ top: 0 }); }}
            onLaunch={launch}
            busy={busy}
            error={error}
          />
        ) : (
        <>
        {/* Split hero */}
        <section id="launch" className="grid items-start gap-10 pt-8 lg:grid-cols-2">
          <div>
            <Badge variant="outline" className="mb-4 border-[#27272A] text-zinc-400">
              12-week idea test · $1,000 default capital — or your real money
            </Badge>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight text-zinc-50 md:text-5xl">
              Validate any business with $1,000 — or the real money you actually have
            </h1>
            <p className="mt-4 max-w-xl text-zinc-400">
              Real taxes, bank loans at 0.5%/week, elastic demand, competitors who
              undercut you, and unsold stock that turns into waste. Crank price and
              quantity and you will go bankrupt — like reality.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-zinc-200">Company name</span>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="AquaShine Mobile"
                  className="w-full rounded-xl border border-[#27272A] bg-[#18181B] px-4 py-3 text-zinc-50 outline-none placeholder:text-zinc-400 focus:border-zinc-500"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 flex items-center gap-1 text-sm font-medium text-zinc-200">
                  <MapPin size={14} /> City
                </span>
                <select
                  value={cityId}
                  onChange={(e) => setCityId(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#27272A] bg-[#18181B] px-4 py-3 text-zinc-50 outline-none focus:border-zinc-500"
                >
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}, {c.country}</option>
                  ))}
                </select>
                <span className="mt-1.5 block text-xs text-zinc-400">{city.note} Rent ×{city.rentFactor} · demand ×{city.demandFactor} · tax {(city.taxRate * 100).toFixed(0)}%</span>
              </label>
            </div>
            {/* Mode: preset idea vs Build it your way */}
            <div className="mt-5 flex gap-1.5">
              <button aria-pressed={mode === "preset"} onClick={() => setMode("preset")}
                className={`flex-1 rounded-lg px-3 py-2.5 text-sm ${mode === "preset" ? "bg-zinc-50 font-semibold text-zinc-950" : "border border-[#27272A] text-zinc-300 hover:border-zinc-500"}`}>
                💡 Describe an idea
              </button>
              <button aria-pressed={mode === "custom"} onClick={() => setMode("custom")}
                className={`flex-1 rounded-lg px-3 py-2.5 text-sm ${mode === "custom" ? "bg-zinc-50 font-semibold text-zinc-950" : "border border-[#27272A] text-zinc-300 hover:border-zinc-500"}`}>
                🛠️ Build it your way
              </button>
            </div>
            {mode === "custom" ? (
              <div className="mt-3">
                <p className="mb-3 text-sm text-zinc-400">
                  Put in <b className="text-zinc-50">your actual business</b> — AI calculates demand, supply,
                  market price and real costs from your description, and shows its reasoning.
                </p>
                <CustomBuilder value={custom}
                  onChange={(c) => { setCustom(c); setAiAnalysis(null); }}
                  onAiRecalculate={aiRecalculate} aiBusy={aiBusy} aiNote={aiNote} />
              </div>
            ) : (
            <>
            <label className="mt-3 block">
              <span className="mb-1.5 flex items-center gap-2 text-sm font-medium text-zinc-200">
                <Lightbulb size={16} /> Your business idea
              </span>
              <textarea
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                rows={3}
                placeholder="Door-to-door eco-friendly waterless car wash service for apartment complexes"
                className="w-full rounded-xl border border-[#27272A] bg-[#18181B] p-4 text-zinc-50 outline-none placeholder:text-zinc-400 focus:border-zinc-500"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  aria-pressed={idea === p.idea}
                  onClick={() => setIdea(p.idea)}
                  className="rounded-full border border-[#27272A] bg-[#18181B] px-3 py-1 text-sm text-zinc-300 transition-colors hover:border-zinc-500 hover:text-zinc-50"
                >
                  {p.label}
                </button>
              ))}
            </div>
            </>
            )}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 flex items-center gap-1 text-sm font-medium text-zinc-200"><Gauge size={14} /> Difficulty</span>
                <div className="flex gap-1.5">
                  {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
                    <button key={d} aria-pressed={difficulty === d} onClick={() => setDifficulty(d)}
                      className={`flex-1 rounded-lg px-2 py-2 text-sm ${difficulty === d ? "bg-zinc-50 font-semibold text-zinc-950" : "border border-[#27272A] text-zinc-300 hover:border-zinc-500"}`}>
                      {DIFFICULTIES[d].label}
                    </button>
                  ))}
                </div>
                <span className="mt-1 block text-xs text-zinc-400">{DIFFICULTIES[difficulty].blurb}</span>
              </div>
              <div>
                <span className="mb-1.5 flex items-center gap-1 text-sm font-medium text-zinc-200"><FlaskConical size={14} /> Scenario</span>
                <select value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)}
                  className="w-full appearance-none rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-sm text-zinc-50 outline-none focus:border-zinc-500">
                  {(Object.keys(SCENARIOS) as Scenario[]).map((sc) => (
                    <option key={sc} value={sc}>{SCENARIOS[sc].label}</option>
                  ))}
                </select>
                <span className="mt-1 block text-xs text-zinc-400">{SCENARIOS[scenario].blurb}</span>
              </div>
            </div>
            <label className="mt-4 block">
              <span className="mb-1.5 flex items-center gap-1 text-sm font-medium text-zinc-200">
                <Wallet size={14} /> Your real starting money (optional $)
              </span>
              <input type="number" min={50} step={10} value={capitalInput}
                onChange={(e) => setCapitalInput(e.target.value)}
                placeholder={`Default ${money(DIFFICULTIES[difficulty].startingCash)} — or type what you actually have, e.g. 350`}
                className="w-full rounded-xl border border-[#27272A] bg-[#18181B] px-4 py-3 text-zinc-50 outline-none placeholder:text-zinc-400 focus:border-zinc-500" />
              <span className="mt-1 block text-xs text-zinc-400">
                Card, bank credit limit (~{money(Math.round(Math.min(3000, Math.max(250, startingCapital * 0.7)) / 10) * 10)}) and allocation all scale to {money(startingCapital)}.
              </span>
            </label>
            {error && <p role="alert" className="mt-4" style={{ color: LOSS }}>{error}</p>}
            <Button
              onClick={continueToSetup}
              disabled={!effectiveIdea.trim()}
              className="mt-6 h-12 w-full text-base font-semibold sm:w-auto sm:px-8"
            >
              <Play size={18} /> Build my business in {city.label} →
            </Button>
            <p className="mt-2 text-xs text-zinc-400">
              Next: detailed setup choices, then make your business card and load it with fake money.
            </p>
          </div>

          {/* Live preview: updates as you type name / pick city / write idea */}
          <div className="overflow-hidden rounded-2xl border border-[#27272A] bg-[#18181B]">
            <div className="relative">
              <Image src={estimate.bannerUrl} alt={estimate.category.name} width={1600} height={900}
                className="h-52 w-full object-cover" priority />
              <div className="absolute inset-0 bg-gradient-to-t from-[#18181B] via-[#18181B]/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xl font-semibold tracking-tight text-zinc-50">
                    {companyName.trim() || estimate.category.name}
                  </span>
                  <Badge variant="outline" className="border-white/20 bg-black/40 text-zinc-200">
                    <MapPin size={12} /> {city.label}, {city.country}
                  </Badge>
                  <Badge variant="secondary">{DIFFICULTIES[difficulty].label} · {SCENARIOS[scenario].label}</Badge>
                </div>
                <p className="mt-1 text-sm text-zinc-300">
                  {estimate.category.product} for {estimate.category.targetCustomer}
                </p>
              </div>
              <Badge className="absolute right-3 top-3 bg-black/60 text-zinc-100 backdrop-blur">Live preview</Badge>
            </div>
            <div className="grid grid-cols-2 gap-px bg-[#27272A] text-sm sm:grid-cols-4">
              {[
                ["Market price", money(estimate.basePrice)],
                ["Weekly buyers", `~${estimate.baseDemand} (cap ${estimate.marketCap})`],
                ["Fixed costs", `${money(estimate.fixedWeeklyCost)}/wk`],
                ["Tax on profit", `${(estimate.taxRate * 100).toFixed(0)}%`],
              ].map(([k, v]) => (
                <div key={k} className="bg-[#18181B] p-3">
                  <div className="text-xs text-zinc-400">{k}</div>
                  <div className="num mt-0.5 font-semibold text-zinc-50">{v}</div>
                </div>
              ))}
            </div>
            <div className="p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1.5 font-medium text-zinc-200">
                  <Lock size={14} /> Real cost per sale — derived, not chosen
                </span>
                <span className="num font-semibold text-zinc-50">{money(estimate.unitCost)}</span>
              </div>
              <div className="mt-3 space-y-2">
                {([
                  ["Materials / ingredients", estimate.costStack.materials],
                  [`Labor time (${city.label} wages)`, estimate.costStack.labor],
                  ["Packaging / delivery", estimate.costStack.packaging],
                  ["Payment & platform fees", estimate.costStack.fees],
                ] as [string, number][]).map(([k, v]) => (
                  <div key={k} className="flex items-center gap-3 text-sm">
                    <span className="w-44 shrink-0 text-zinc-400">{k}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#27272A]">
                      <div className="h-full rounded-full bg-zinc-400 transition-all duration-300"
                        style={{ width: `${estimate.unitCost > 0 ? (v / estimate.unitCost) * 100 : 0}%` }} />
                    </div>
                    <span className="num w-16 text-right text-zinc-200">{money(v)}</span>
                  </div>
                ))}
              </div>
              <p className="num mt-3 text-xs text-zinc-400">
                Gross margin {estimate.marginPct}% at market price · break-even ≈ {estimate.breakEvenUnits ?? "never"} sales/week (incl. $50 marketing) · elasticity {estimate.elasticity.toFixed(1)}
              </p>
              <p className="mt-2 text-sm text-zinc-400">
                {mode === "custom" ? (aiAnalysis?.feedback ?? customEstimate.analysis.feedback) : estimate.category.initialFeedback}
              </p>
              {mode === "custom" && (
                <div className="mt-4 border-t border-[#27272A] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-zinc-50">🤖 Why these numbers?</span>
                    <Badge variant="outline" className="border-[#27272A] text-zinc-400">
                      supply {(aiAnalysis ?? customEstimate.analysis).supplyCapacity}/wk · lead {(aiAnalysis ?? customEstimate.analysis).leadTimeDays}d
                    </Badge>
                  </div>
                  <div className="mt-2 grid gap-2">
                    {(aiAnalysis ?? customEstimate.analysis).reasoning.map((r) => (
                      <div key={r.label} className="rounded-lg bg-[#09090B] p-3 text-sm">
                        <span className="font-medium text-zinc-50">{r.label}: </span>
                        <span className="num font-semibold text-zinc-50">{r.value}</span>
                        <p className="mt-0.5 text-zinc-400">{r.why}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 grid gap-1.5">
                    {(aiAnalysis ?? customEstimate.analysis).risks.map((r) => (
                      <p key={r} className="flex gap-1.5 text-sm" style={{ color: LOSS }}>
                        <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {r}
                      </p>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">Change any input on the left and this recalculates instantly.</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Showcase */}
        <section className="mt-16">
          <h2 className="text-xl font-semibold tracking-tight text-zinc-50">
            Simulated case studies
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Same engine you are about to run. Sensible pricing, batch matched to demand.
          </p>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {SHOWCASE.map((c) => (
              <Card key={c.title} className="overflow-hidden border-[#27272A] bg-[#18181B] py-0">
                <div className="relative h-36">
                  <Image src={c.img} alt={c.title} fill className="object-cover" sizes="(max-width:768px) 100vw, 33vw" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#18181B] to-transparent" />
                </div>
                <CardContent className="p-4">
                  <div className="font-medium text-zinc-50">{c.title}</div>
                  <div className="num mt-1 text-sm text-zinc-400">
                    {money(c.from)} →{" "}
                    <span className="font-semibold" style={{ color: PROFIT }}>{money(c.to)}</span>{" "}
                    in 12 weeks
                  </div>
                  <Badge variant="secondary" className="mt-3">{c.lesson}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Economic rigor strip */}
        <section className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            { icon: <Percent size={20} />, title: "Real Tax & Interest Engines", body: "10–25% effective tax on profit, 0.5%/week compound loan interest, credit limit ~70% of your capital, real bankruptcy." },
            { icon: <Package size={20} />, title: "Inventory & Cash-Flow Traps", body: "Unsold production is waste. Suppliers are paid up front, so profit and cash tell different stories." },
            { icon: <ShieldAlert size={20} />, title: "Blunt Market Shocks", body: "Elastic demand, a hard market-size cap, saturating ads, and competitors who undercut greedy pricing." },
          ].map((f) => (
            <Card key={f.title} className="border-[#27272A] bg-[#18181B]">
              <CardContent className="p-5">
                <div className="text-zinc-50">{f.icon}</div>
                <div className="mt-3 font-medium text-zinc-50">{f.title}</div>
                <p className="mt-1 text-sm text-zinc-400">{f.body}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* More showcase */}
        <section className="mt-12 grid gap-4 md:grid-cols-3">
          {SHOWCASE2.map((c) => (
            <Card key={c.title} className="overflow-hidden border-[#27272A] bg-[#18181B] py-0">
              <div className="relative h-32">
                <Image src={c.img} alt={c.title} fill className="object-cover" sizes="(max-width:768px) 100vw, 33vw" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#18181B] to-transparent" />
              </div>
              <CardContent className="p-4">
                <div className="font-medium text-zinc-50">{c.title}</div>
                <div className="num mt-1 text-sm text-zinc-400">{money(c.from)} → <span className="font-semibold" style={{ color: PROFIT }}>{money(c.to)}</span> in 12 weeks</div>
                <Badge variant="secondary" className="mt-3">{c.lesson}</Badge>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* How it works */}
        <section id="how" className="mt-16 scroll-mt-6">
          <h2 className="text-xl font-semibold tracking-tight text-zinc-50">How it works</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-4">
            {[
              ["1 · Describe it", "Name, city, and your idea in plain words. The engine prices it like the real market — you don't get to invent cheap costs."],
              ["2 · See real costs", "Materials, your labor time at city wages, packaging, and fees stack into one honest cost per sale. Locked."],
              ["3 · Decide weekly", "Price, production batch, marketing, loans. A pre-flight calculator warns you before you burn cash."],
              ["4 · Survive 12 weeks", "Taxes, waste, competitors, and compound interest run every week. End rich, broke, or bankrupt — then export the report."],
            ].map(([t, b]) => (
              <Card key={t} className="border-[#27272A] bg-[#18181B]"><CardContent className="p-5">
                <div className="font-medium text-zinc-50">{t}</div>
                <p className="mt-1 text-sm text-zinc-400">{b}</p>
              </CardContent></Card>
            ))}
          </div>
        </section>

        {/* Methodology */}
        <section id="methodology" className="mt-16 scroll-mt-6">
          <h2 className="text-xl font-semibold tracking-tight text-zinc-50">Methodology — the economics under the hood</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {[
              ["Elastic demand", "Demand = base buyers × (rival price ÷ your price)^elasticity. Elasticity runs 1.1 (necessities like tutoring) to 2.2 (impulse buys). Price above rivals and switchers leave even faster."],
              ["Hard market cap", "A new solo business can only reach so many buyers a week (cap = 2.2× base demand). No ad budget prints customers who don't exist; marketing lift saturates exponentially."],
              ["Derived unit cost", "Cost per sale = materials + labor at city wages + packaging + payment fees, clamped to the category's honest band (e.g. resale 55–80% of price, tutoring 10–30%). Nobody picks it — that's the point."],
              ["City economics", "Rent scales fixed costs, population scales demand, wages scale the labor slice, and each city has its own effective tax rate. Same idea, different city, different business."],
              ["Waste & cash traps", "Unsold production expires (food/services 90–100%, durables less). Suppliers are paid up front, so a profitable week can still drain cash."],
              ["Debt & bankruptcy", "Borrow up to ~70% of your starting capital at 0.5%/week compounding (~30%/yr). Negative cash auto-draws credit; when cash + credit hit zero, you're bankrupt."],
            ].map(([t, b]) => (
              <Card key={t} className="border-[#27272A] bg-[#18181B]"><CardContent className="p-5">
                <div className="font-medium text-zinc-50">{t}</div>
                <p className="mt-1 text-sm text-zinc-400">{b}</p>
              </CardContent></Card>
            ))}
          </div>
        </section>

        {/* Leaderboard preview + saved runs compare */}
        <section id="leaderboard" className="mt-16 scroll-mt-6">
          <h2 className="text-xl font-semibold tracking-tight text-zinc-50">Leaderboard preview</h2>
          <p className="mt-1 text-sm text-zinc-400">Top simulated runs on this engine. Beat them with your idea.</p>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#27272A]">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-[#18181B] text-zinc-400"><tr>
                <th className="px-4 py-3 font-medium">#</th><th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">City</th><th className="px-4 py-3 font-medium">Idea</th>
                <th className="px-4 py-3 text-right font-medium">Final cash</th><th className="px-4 py-3 text-right font-medium">ROI</th>
              </tr></thead>
              <tbody>
                {LEADERBOARD.map((r) => (
                  <tr key={r.rank} className="border-t border-[#27272A] bg-[#09090B]">
                    <td className="num px-4 py-3 text-zinc-400">{r.rank}</td>
                    <td className="px-4 py-3 font-medium text-zinc-50">{r.name}</td>
                    <td className="px-4 py-3 text-zinc-400">{r.city}</td>
                    <td className="px-4 py-3 text-zinc-400">{r.idea}</td>
                    <td className="num px-4 py-3 text-right text-zinc-50">{money(r.cash)}</td>
                    <td className="num px-4 py-3 text-right font-semibold" style={{ color: r.roi.startsWith("-") ? LOSS : PROFIT }}>{r.roi}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {savedRuns.length > 0 && (
            <div className="mt-6">
              <h3 className="font-semibold text-zinc-50">Your saved runs — compare</h3>
              <div className="mt-3 overflow-x-auto rounded-2xl border border-[#27272A]">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-[#18181B] text-zinc-400"><tr>
                    <th className="px-4 py-3 font-medium">Company</th><th className="px-4 py-3 font-medium">City</th>
                    <th className="px-4 py-3 font-medium">Mode</th><th className="px-4 py-3 text-right font-medium">Weeks</th>
                    <th className="px-4 py-3 text-right font-medium">Final cash</th><th className="px-4 py-3 text-right font-medium">ROI</th>
                  </tr></thead>
                  <tbody>
                    {savedRuns.map((r, i) => (
                      <tr key={i} className="border-t border-[#27272A] bg-[#09090B]">
                        <td className="px-4 py-3 font-medium text-zinc-50">{r.name}{r.bankrupt ? " 💀" : ""}</td>
                        <td className="px-4 py-3 text-zinc-400">{r.city}</td>
                        <td className="px-4 py-3 text-zinc-400">{r.difficulty} · {r.scenario}</td>
                        <td className="num px-4 py-3 text-right text-zinc-400">{r.weeks}</td>
                        <td className="num px-4 py-3 text-right text-zinc-50">{money(r.finalCash)}</td>
                        <td className="num px-4 py-3 text-right font-semibold" style={{ color: r.roi >= 0 ? PROFIT : LOSS }}>{r.roi >= 0 ? "+" : ""}{r.roi}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* FAQ */}
        <section id="faq" className="mt-16 scroll-mt-6">
          <h2 className="text-xl font-semibold tracking-tight text-zinc-50">FAQ</h2>
          <div className="mt-5 space-y-3">
            {[
              ["Why can't I set my own cost per unit?", "Because that's how fake business plans are born. Real cost = materials + your time at city wages + packaging + fees. The simulator derives it from your category and city, shows the stack, and locks it."],
              ["Why did raising price kill my sales?", "Elasticity. Buyers compare you to rivals; price 40% above them and most walk. Revenue per sale rises, buyers collapse faster. The optimum sits near market price."],
              ["I made profit but cash went down. Bug?", "No — that's the lesson. Stock is paid up front and unsold units waste. Profit is an opinion; cash is a fact."],
              ["Does the city actually matter?", "Yes: rent, demand, wages, and tax all change. A car wash in Mexico City and one in New York are different businesses with the same name."],
              ["Is this real money?", "No. Virtual capital only — the mistakes are free, the lessons are real."],
            ].map(([q, a]) => (
              <details key={q} className="rounded-xl border border-[#27272A] bg-[#18181B] px-5 py-4">
                <summary className="cursor-pointer font-medium text-zinc-50">{q}</summary>
                <p className="mt-2 text-sm text-zinc-400">{a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#27272A] bg-[#18181B] p-6">
            <div>
              <div className="text-lg font-semibold text-zinc-50">Do you want to build your own business simulator?</div>
              <p className="text-sm text-zinc-400">Start by surviving this one. Then steal the engine ideas: elastic demand, derived costs, compound debt.</p>
            </div>
            <a href="#launch" className="rounded-lg bg-zinc-50 px-5 py-3 font-semibold text-zinc-950">Try your idea ↑</a>
          </div>
        </section>
        </>
        )}
      </main>
    );
  }

  /* ---------------- Dashboard ---------------- */
  const chartData = state.history.map((w) => ({
    week: `W${w.week}`,
    cash: w.cashAfter,
    debt: w.debtAfter,
    profit: w.netProfit,
    revenue: w.revenue,
  }));
  const mentorFeed = [...state.history].reverse();
  const roi = ((state.cash - state.debt - state.startingCash) / state.startingCash) * 100;
  const totalWaste = state.history.reduce((s, w) => s + w.wasteCost, 0);
  const totalTax = state.history.reduce((s, w) => s + w.taxPaid, 0);
  const totalInterest = state.history.reduce((s, w) => s + w.interestPaid, 0);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col px-4 py-5 xl:px-10">
      <TutorialTour open={tutorial} onClose={() => setTutorial(false)} lang={lang} />
      <div className="mb-3 flex justify-end"><SettingsBar currency={currency} setCurrency={setCurrency} lang={lang} setLang={setLang} onTutorial={() => setTutorial(true)} /></div>
      {/* Company banner */}
      <header className="relative overflow-hidden rounded-2xl border border-[#27272A]">
        <Image
          src={state.bannerUrl}
          alt={state.name}
          width={1600}
          height={500}
          className="h-44 w-full object-cover md:h-52"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">{state.name}</h1>
              <Badge variant="outline" className="border-white/20 bg-black/40 text-zinc-200">
                <MapPin size={12} /> {state.location}
              </Badge>
              <Badge variant="secondary" className="num">
                Week {Math.min(state.week, state.maxWeeks)} / {state.maxWeeks}
              </Badge>
              <Badge variant="outline" className="border-white/20 bg-black/40 text-zinc-200">
                {DIFFICULTIES[state.difficulty].label} · {SCENARIOS[state.scenario].label}
              </Badge>
              {state.isBankrupt && (
                <Badge style={{ background: LOSS, color: "#09090B" }}>Bankrupt</Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-zinc-300">
              {state.product} for {state.targetCustomer} · via {state.channel}
            </p>
            {state.setupChoices.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {state.setupChoices.map((c) => (
                  <Badge key={c.questionId} variant="outline" className="border-white/20 bg-black/40 text-zinc-200">
                    {c.optionLabel}
                  </Badge>
                ))}
                <Badge variant="outline" className="num border-white/20 bg-black/40 text-zinc-200">
                  Card •••• {state.card.last4}
                </Badge>
              </div>
            )}
            {state.customAnalysis && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge variant="outline" className="num border-white/20 bg-black/40 text-zinc-200">
                  🛠️ Your business · demand ~{state.customAnalysis.demandWeekly}/wk
                </Badge>
                <Badge variant="outline" className="num border-white/20 bg-black/40 text-zinc-200">
                  supply cap {state.customAnalysis.supplyCapacity}/wk · lead {state.customAnalysis.leadTimeDays}d
                </Badge>
                <Badge variant="outline" className="num border-white/20 bg-black/40 text-zinc-200">
                  started with {money(state.startingCash)}
                </Badge>
              </div>
            )}
            <div className="mt-3 h-1.5 w-64 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(Math.min(state.week - 1, state.maxWeeks) / state.maxWeeks) * 100}%`,
                  background: PROFIT,
                }}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Dialog>
              <DialogTrigger
                render={<Button variant="outline" size="sm" className="border-white/20 bg-black/40 text-zinc-50" />}
              >
                <CircleHelp size={16} /> Concepts
              </DialogTrigger>
              <DialogContent className="border-[#27272A] bg-[#18181B] text-zinc-50">
                <DialogHeader>
                  <DialogTitle>How reality works here</DialogTitle>
                  <DialogDescription className="text-zinc-400">
                    Plain words, real economics.
                  </DialogDescription>
                </DialogHeader>
                <ul className="space-y-3 text-sm text-zinc-300">
                  <li><b className="text-zinc-50">Elasticity {state.elasticity.toFixed(1)}</b> — raise price 10% above rivals and demand falls roughly {(state.elasticity * 10).toFixed(0)}%, plus switchers.</li>
                  <li><b className="text-zinc-50">Market cap</b> — at most <span className="num">{state.marketCap}</span> buyers/week exist for you, whatever you spend.</li>
                  <li><b className="text-zinc-50">Waste</b> — unsold units expire at {(state.wasteRate * 100).toFixed(0)}%. Producing past demand is buying trash.</li>
                  <li><b className="text-zinc-50">Tax & debt</b> — {(state.taxRate * 100).toFixed(0)}% tax on profit; loans cost 0.5%/week compounding, max {money(state.maxDebt)}.</li>
                </ul>
              </DialogContent>
            </Dialog>
            <Button variant="outline" size="sm" onClick={saveRun} className="border-white/20 bg-black/40 text-zinc-50">
              <Save size={16} /> Save run
            </Button>
            <Button variant="outline" size="sm" onClick={exportReport} className="border-white/20 bg-black/40 text-zinc-50">
              <Download size={16} /> Export
            </Button>
            {saveNote && <span aria-live="polite" className="self-center rounded-lg bg-black/50 px-3 py-1.5 text-xs text-zinc-100">{saveNote}</span>}
            <Button variant="outline" size="sm" onClick={reset} className="border-white/20 bg-black/40 text-zinc-50">
              <RotateCcw size={16} /> New idea
            </Button>
          </div>
        </div>
      </header>

      {state.initialFeedback && state.history.length === 0 && (
        <div className="mt-3 flex gap-3 rounded-xl border border-[#27272A] bg-[#18181B] p-4 text-sm">
          <Sparkles size={18} className="mt-0.5 shrink-0 text-zinc-300" />
          <p className="text-zinc-300">
            <b className="text-zinc-50">Blunt first read:</b> {state.initialFeedback}
          </p>
        </div>
      )}

      {/* Dashboard tabs */}
      <nav aria-label="Dashboard sections" className="mt-3 flex flex-wrap gap-1.5 rounded-xl border border-[#27272A] bg-[#18181B] p-1.5">
        {([
          ["command", L[lang].command],
          ["bank", L[lang].bank],
          ["market", L[lang].market],
          ["customers", L[lang].customers],
          ["goals", L[lang].goalsTab],
          ["compare", L[lang].compare],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            aria-pressed={dashTab === id}
            aria-current={dashTab === id ? "page" : undefined}
            onClick={() => setDashTab(id)}
            className={`flex min-w-28 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
              dashTab === id ? "bg-zinc-50 font-semibold text-zinc-950" : "text-zinc-300 hover:text-zinc-50"
            }`}
          >
            {id === "bank" ? <Landmark size={16} /> : <Play size={16} />}
            {label}
            {id === "bank" && (
              <span className="num text-xs opacity-70">
                {money(state.cash)} · score {state.bank.creditScore}
                {state.debt > 0 ? ` · debt ${money(state.debt)}` : ""}
              </span>
            )}
          </button>
        ))}
      </nav>

      {dashTab !== "command" && dashTab !== "bank" ? (
        <FeaturePack state={state} initial={initialState} lang={lang} fmt={money} section={dashTab}
          onLoad={(s) => { setState(s); setInitialState(JSON.parse(JSON.stringify(s))); setLast(s.history[s.history.length - 1] ?? null); setPrice(s.price); setDashTab("command"); }} />
      ) : dashTab === "bank" ? (
        <div className="mt-3">
          <BankTab state={state} onStateChange={setState} />
        </div>
      ) : (
      <>
      {/* KPI row: cash / debt / margin / demand */}
      <section className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className={`border-[#27272A] bg-[#18181B] py-0 ${bankClass}`}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-sm text-zinc-400">
              <span className="flex items-center gap-2"><Wallet size={16} /> Cash balance</span>
              {bankHealth === "danger" && <Badge style={{ background: LOSS, color: "#09090B" }}>Debt &gt; cash</Badge>}
              {bankHealth === "warning" && <Badge className="bg-amber-500 text-zinc-950">Low runway</Badge>}
              {bankHealth === "healthy" && <Badge style={{ background: PROFIT, color: "#09090B" }}>Healthy</Badge>}
            </div>
            <div className="mt-1 text-2xl font-semibold" style={{ color: state.cash < 0 ? LOSS : "#FAFAFA" }}>
              <AnimatedMoney value={state.cash} />
            </div>
            <div className="num mt-1 text-xs text-zinc-400">
              started {money(state.startingCash)} · net worth {money(state.cash - state.debt)}
            </div>
          </CardContent>
        </Card>
        <Kpi
          icon={<Landmark size={16} />}
          label="Bank debt"
          color={state.debt > 0 ? LOSS : "#FAFAFA"}
          sub={`limit ${money(state.maxDebt)} · 0.5%/wk`}
        >
          <AnimatedMoney value={state.debt} />
        </Kpi>
        <Kpi
          icon={netMargin >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          label="Net profit margin"
          color={totalRevenue === 0 ? "#FAFAFA" : netMargin >= 0 ? PROFIT : LOSS}
          sub={`total profit ${money(totalProfit)}`}
        >
          <span className="num">{totalRevenue > 0 ? `${netMargin.toFixed(1)}%` : "—"}</span>
        </Kpi>
        <Kpi
          icon={<Users size={16} />}
          label="Customer demand"
          sub={`market cap ${state.marketCap}/wk · rival ${money(state.competitorPrice)}`}
        >
          <span className="num">
            {last ? `${last.demand} units` : `${state.baseDemand} base`}
          </span>
        </Kpi>
      </section>

      {/* Bento: decisions 40% | charts + mentor 60% */}
      <section className="mt-3 grid flex-1 gap-3 lg:grid-cols-[2fr_3fr]">
        <div className="flex flex-col gap-3">
          {!seasonOver ? (
            <Card className="border-[#27272A] bg-[#18181B]">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-zinc-50">
                  Week <span className="num">{state.week}</span> decisions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <DecisionSlider
                  icon={<Tag size={16} />}
                  label="Unit price"
                  display={<><span className="num">{money(price)}</span><span className="text-zinc-400"> · cost </span><span className="num">{money(state.unitCost)}</span><span className="text-zinc-400"> · rival </span><span className="num">{money(state.competitorPrice)}</span></>}
                  min={Math.max(0.5, Math.round(state.basePrice * 0.4 * 2) / 2)}
                  max={Math.round(state.basePrice * 2.5 * 2) / 2}
                  step={state.basePrice < 20 ? 0.5 : 1}
                  value={price}
                  onChange={setPrice}
                />
                <DecisionSlider
                  icon={<Package size={16} />}
                  label={state.supplyCapacity ? `Production batch (supply cap ${state.supplyCapacity}/wk)` : "Production batch"}
                  display={<><span className="num">{stock}</span><span className="text-zinc-400"> units · </span><span className="num">{money(stock * state.unitCost)}</span></>}
                  min={0}
                  max={state.supplyCapacity ? Math.min(state.baseDemand * 3, state.supplyCapacity) : state.baseDemand * 3}
                  step={1}
                  value={stock}
                  onChange={setStock}
                />
                <DecisionSlider
                  icon={<Megaphone size={16} />}
                  label="Marketing spend"
                  display={<span className="num">{money(marketing)}</span>}
                  min={0}
                  max={300}
                  step={5}
                  value={marketing}
                  onChange={setMarketing}
                />
                <div className="flex flex-wrap gap-2">
                  {CHANNELS.map((c) => (
                    <button
                      key={c.id}
                      aria-pressed={channel === c.id}
                      onClick={() => setChannel(c.id)}
                      className={`rounded-full px-3 py-1 text-sm transition-colors ${
                        channel === c.id
                          ? "bg-zinc-50 font-medium text-zinc-950"
                          : "border border-[#27272A] text-zinc-300 hover:border-zinc-500"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                {/* Pre-flight calculator */}
                <div className="rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2.5 text-sm">
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    Pre-flight calculator
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="text-zinc-400">
                      Estimated outflow:{" "}
                      <span className="num font-semibold text-zinc-50">{money(outflow)}</span>
                    </span>
                    <span className="text-zinc-400">
                      Break-even:{" "}
                      <span className="num font-semibold text-zinc-50">{breakEven} units</span>
                    </span>
                    <span className="text-zinc-400">
                      Expected demand:{" "}
                      <span className="num font-semibold" style={{ color: expectedDemand >= (breakEven ?? 0) ? PROFIT : LOSS }}>
                        ~{expectedDemand} buyers
                      </span>
                    </span>
                  </div>
                  {price <= state.unitCost && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs" style={{ color: LOSS }}>
                      <AlertTriangle size={13} /> Price at or below cost — every sale loses money.
                    </p>
                  )}
                  {overproduction > expectedDemand * 0.25 && overproduction > 5 && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-500">
                      <AlertTriangle size={13} /> Batch exceeds expected demand by ~{overproduction} units — most of that becomes waste ({money(overproduction * state.unitCost * state.wasteRate)} burned).
                    </p>
                  )}
                  {outflow > state.cash && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-500">
                      <AlertTriangle size={13} /> Outflow exceeds cash on hand — sales or the credit line must cover the gap.
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="h-11 flex-1 border-[#27272A] bg-[#09090B]"
                    onClick={() => setDashTab("bank")}
                  >
                    <Landmark size={17} /> Open Bank tab
                    {state.debt > 0 && <span className="num" style={{ color: LOSS }}>{money(state.debt)}</span>}
                  </Button>
                  <Button onClick={executeWeek} disabled={busy} aria-busy={busy} className="h-11 flex-[2] font-semibold">
                    {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} />} {busy ? "Running week…" : `Execute Week ${state.week}`}
                  </Button>
                </div>
                {error && <p role="alert" className="text-sm" style={{ color: LOSS }}>{error}</p>}
              </CardContent>
            </Card>
          ) : (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-[#27272A] bg-[#18181B]">
                <CardContent className="p-6 text-center">
                  {state.isBankrupt ? (
                    <ShieldAlert className="mx-auto" size={36} style={{ color: LOSS }} />
                  ) : (
                    <Trophy className="mx-auto text-zinc-50" size={36} />
                  )}
                  <h2 className="mt-3 text-2xl font-semibold text-zinc-50">
                    {state.isBankrupt
                      ? `Bankrupt in week ${state.history.length}. Cash and credit ran out.`
                      : totalProfit > 0
                        ? "It works. This idea made money."
                        : "This version loses money. Now you know — for free."}
                  </h2>
                  <div className="mx-auto mt-5 grid max-w-lg grid-cols-3 gap-3 text-center">
                    <div>
                      <div className="text-xs text-zinc-400">Final cash</div>
                      <div className="num text-xl font-semibold text-zinc-50">{money(state.cash)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-zinc-400">Debt left</div>
                      <div className="num text-xl font-semibold" style={{ color: state.debt > 0 ? LOSS : "#FAFAFA" }}>{money(state.debt)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-zinc-400">ROI on starting capital</div>
                      <div className="num text-xl font-semibold" style={{ color: roi >= 0 ? PROFIT : LOSS }}>
                        {roi >= 0 ? "+" : ""}{roi.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                  <ul className="mx-auto mt-5 max-w-lg space-y-1.5 text-left text-sm text-zinc-300">
                    <li>· Total profit <span className="num">{money(totalProfit)}</span> on revenue <span className="num">{money(totalRevenue)}</span> ({netMargin.toFixed(1)}% net margin)</li>
                    <li>· Waste burned <span className="num" style={{ color: totalWaste > 0 ? LOSS : undefined }}>{money(totalWaste)}</span> · taxes <span className="num">{money(totalTax)}</span> · loan interest <span className="num">{money(totalInterest)}</span></li>
                    <li>· {state.customersTotal} customers served · rating {state.rating.toFixed(1)}/5</li>
                    <li>
                      {state.isBankrupt
                        ? "· Lesson: cash + credit is a hard wall. Smaller batches, market price, less marketing — run it again."
                        : totalProfit > 0
                          ? "· Next test: get the first 10 real customers at this price."
                          : "· Change one number — price, batch, or marketing — and run it again."}
                    </li>
                  </ul>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    <Button onClick={saveRun} variant="outline" className="border-[#27272A]"><Save size={16} /> Save & compare</Button>
                    <Button onClick={exportReport} variant="outline" className="border-[#27272A]"><Download size={16} /> Export report</Button>
                    <Button onClick={reset} className="font-semibold">Try another idea</Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Locked cost stack + strategy tip */}
          <Card className="border-[#27272A] bg-[#18181B]">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1.5 font-semibold text-zinc-50">
                  <Lock size={14} /> Cost per sale — derived, locked
                </span>
                <span className="num font-semibold text-zinc-50">{money(state.unitCost)}</span>
              </div>
              <div className="mt-3 space-y-2">
                {([
                  ["Materials / ingredients", state.costBreakdown.materials],
                  [`Labor time (${state.location} wages)`, state.costBreakdown.labor],
                  ["Packaging / delivery", state.costBreakdown.packaging],
                  ["Payment & platform fees", state.costBreakdown.fees],
                ] as [string, number][]).map(([k, v]) => (
                  <div key={k} className="flex items-center gap-3 text-sm">
                    <span className="w-44 shrink-0 text-zinc-400">{k}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#27272A]">
                      <div className="h-full rounded-full bg-zinc-400" style={{ width: `${state.unitCost > 0 ? (v / state.unitCost) * 100 : 0}%` }} />
                    </div>
                    <span className="num w-16 text-right text-zinc-200">{money(v)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 flex gap-2 rounded-lg border border-[#27272A] bg-[#09090B] p-3 text-sm text-zinc-300">
                <Lightbulb size={16} className="mt-0.5 shrink-0 text-zinc-400" />
                <span><b className="text-zinc-50">Week {Math.min(state.week, state.maxWeeks)} tip:</b> {strategyTip(state, last)}</span>
              </p>
            </CardContent>
          </Card>

          {/* Weekly financial statement */}
          <AnimatePresence mode="wait">
            {last && (
              <motion.div
                key={last.week}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
              >
                <Card className="border-[#27272A] bg-[#18181B]">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-zinc-50">
                        Week <span className="num">{last.week}</span>: {last.eventTitle}
                      </h2>
                      <Badge
                        className="num"
                        style={{ background: last.netProfit >= 0 ? PROFIT : LOSS, color: "#09090B" }}
                      >
                        {last.netProfit >= 0 ? "+" : ""}{money(last.netProfit)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-zinc-400">{last.eventDescription}</p>
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm md:grid-cols-4">
                      <Stat label="Sold / demand" value={`${last.unitsSold} / ${last.demand}`} />
                      <Stat label="Revenue" value={money(last.revenue)} />
                      <Stat label="COGS + waste" value={money(last.cogs)} />
                      <Stat label="Waste" value={`${last.wasteUnits} units · ${money(last.wasteCost)}`} color={last.wasteCost > 0 ? LOSS : undefined} />
                      <Stat label="Marketing" value={money(last.marketingSpend)} />
                      <Stat label="Fixed costs" value={money(last.fixedCosts)} />
                      <Stat label="Tax paid" value={money(last.taxPaid)} />
                      <Stat label="Interest" value={money(last.interestPaid)} color={last.interestPaid > 0 ? LOSS : undefined} />
                      <Stat label="Net profit" value={money(last.netProfit)} color={last.netProfit >= 0 ? PROFIT : LOSS} />
                      <Stat label="Cash / debt" value={`${money(last.cashAfter)} / ${money(last.debtAfter)}`} />
                      <Stat label="Rival price" value={money(last.competitorPrice)} />
                      <Stat label="Break-even" value={last.breakEvenUnits ? `${last.breakEvenUnits} sales` : "never"} />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right 60%: cash vs debt + revenue/profit + mentor */}
        <div className="flex flex-col gap-3">
          <Card className="border-[#27272A] bg-[#18181B]">
            <CardContent className="p-4">
              <h3 className="mb-2 text-sm font-semibold text-zinc-50">Cash vs debt</h3>
              <div className="h-44" role="img" aria-label="Line chart of cash and debt by week">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid stroke="#27272A" strokeDasharray="3 3" />
                      <XAxis dataKey="week" stroke="#71717A" fontSize={12} />
                      <YAxis stroke="#71717A" fontSize={12} />
                      <Tooltip contentStyle={{ background: "#18181B", border: "1px solid #27272A", color: "#FAFAFA" }} />
                      <Line type="monotone" dataKey="cash" stroke={PROFIT} strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="debt" stroke={LOSS} strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyChart text="Execute Week 1 to start the cash line." />
                )}
              </div>
            </CardContent>
          </Card>

          <div className="grid flex-1 gap-3 md:grid-cols-2">
            <Card className="border-[#27272A] bg-[#18181B]">
              <CardContent className="flex h-full flex-col p-4">
                <h3 className="mb-2 text-sm font-semibold text-zinc-50">Weekly revenue vs profit</h3>
                <div className="min-h-36 flex-1" role="img" aria-label="Bar chart of weekly revenue and profit">
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid stroke="#27272A" strokeDasharray="3 3" />
                        <XAxis dataKey="week" stroke="#71717A" fontSize={12} />
                        <YAxis stroke="#71717A" fontSize={12} />
                        <Tooltip contentStyle={{ background: "#18181B", border: "1px solid #27272A", color: "#FAFAFA" }} />
                        <Bar dataKey="revenue" fill="#52525B" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="profit" radius={[3, 3, 0, 0]}>
                          {chartData.map((d) => (
                            <Cell key={d.week} fill={d.profit >= 0 ? PROFIT : LOSS} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyChart text="Revenue and profit bars appear here." />
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-[#27272A] bg-[#18181B]">
              <CardContent className="flex h-full flex-col p-4">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-50">
                  <Sparkles size={15} /> Mentor feed
                </h3>
                <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                  {state.initialFeedback && (
                    <div className="rounded-lg border border-[#27272A] bg-[#09090B] p-3">
                      <div className="text-xs text-zinc-400">Before Week 1 · first read</div>
                      <p className="mt-1 text-sm text-zinc-300">{state.initialFeedback}</p>
                    </div>
                  )}
                  {mentorFeed.length === 0 && !state.initialFeedback && (
                    <p className="text-sm text-zinc-400">Blunt feedback lands here after each week.</p>
                  )}
                  <AnimatePresence initial={false}>
                    {mentorFeed.map((w) => (
                      <motion.div
                        key={w.week}
                        layout
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        className="rounded-lg border border-[#27272A] bg-[#09090B] p-3"
                      >
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                          <span className="num">Week {w.week} · {w.eventTitle}</span>
                          <span className="num font-semibold" style={{ color: w.netProfit >= 0 ? PROFIT : LOSS }}>
                            {w.netProfit >= 0 ? "+" : ""}{money(w.netProfit)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-zinc-300">{w.lesson}</p>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
      </>
      )}
    </main>
  );
}

function Kpi({
  icon, label, sub, color = "#FAFAFA", children,
}: {
  icon: React.ReactNode;
  label: string;
  sub?: string;
  color?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="border-[#27272A] bg-[#18181B] py-0">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-sm text-zinc-400">{icon} {label}</div>
        <div className="mt-1 text-2xl font-semibold" style={{ color }}>{children}</div>
        {sub && <div className="num mt-1 text-xs text-zinc-400">{sub}</div>}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div>
      <div className="text-zinc-400">{label}</div>
      <div className="num font-semibold" style={{ color: color ?? "#FAFAFA" }}>{value}</div>
    </div>
  );
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#27272A] text-sm text-zinc-400">
      {text}
    </div>
  );
}

function DecisionSlider({
  icon, label, display, min, max, step, value, onChange,
}: {
  icon: React.ReactNode;
  label: string;
  display: React.ReactNode;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 font-medium text-zinc-200">{icon} {label}</span>
        <span className="text-zinc-100">{display}</span>
      </div>
      <Slider
        aria-label={label}
        min={min}
        max={Math.max(max, min)}
        step={step}
        value={[Math.min(Math.max(value, min), Math.max(max, min))]}
        onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
      />
    </div>
  );
}
