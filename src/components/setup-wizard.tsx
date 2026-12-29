"use client";

import { useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Lock,
  Megaphone,
  Package,
  PiggyBank,
  Play,
  Settings2,
  Wallet,
  Wrench,
} from "lucide-react";
import { branchingFor, combineEffects } from "@/lib/branching";
import { allocationDollars, cardLast4 } from "@/lib/bank";
import { DIFFICULTIES, estimateIdea } from "@/lib/economics";
import { analyzeCustom } from "@/lib/custom";
import type { CustomBusinessInput } from "@/lib/types";
import type {
  BusinessCard,
  CapitalAllocation,
  CardIconId,
  CardStyleId,
  Difficulty,
  Scenario,
} from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { BusinessCardVisual, CARD_ICONS, CARD_STYLES } from "./business-card";

const PROFIT = "#10B981";
const LOSS = "#F43F5E";
const money = (n: number) =>
  `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export interface SetupState {
  selections: Record<string, string>;
  cardStyle: CardStyleId;
  cardIcon: CardIconId;
  holderName: string;
  allocation: CapitalAllocation;
}

export function SetupWizard({
  step,
  idea,
  companyName,
  cityId,
  difficulty,
  scenario,
  setup,
  onSetupChange,
  onBack,
  onNext,
  onLaunch,
  busy,
  error,
  custom,
  startingCapital,
}: {
  step: 2 | 3;
  idea: string;
  companyName: string;
  cityId: string;
  difficulty: Difficulty;
  scenario: Scenario;
  setup: SetupState;
  onSetupChange: (s: SetupState) => void;
  onBack: () => void;
  onNext: () => void;
  onLaunch: () => void;
  busy: boolean;
  error: string;
  custom?: CustomBusinessInput | null;
  startingCapital?: number;
}) {
  const base = useMemo(
    () => custom
      ? analyzeCustom(custom, cityId, difficulty, scenario)
      : estimateIdea(idea || "custom stickers", cityId, difficulty, scenario),
    [idea, cityId, difficulty, scenario, custom],
  );
  const categoryKey = base.category.key;
  const questions = branchingFor(categoryKey);
  const { effects, choices } = useMemo(
    () => combineEffects(categoryKey, setup.selections),
    [categoryKey, setup.selections],
  );
  const estimate = useMemo(
    () => custom
      ? analyzeCustom(custom, cityId, difficulty, scenario, effects)
      : estimateIdea(idea || "custom stickers", cityId, difficulty, scenario, effects),
    [idea, cityId, difficulty, scenario, effects, custom],
  );
  const startingCash = startingCapital ?? DIFFICULTIES[difficulty].startingCash;
  const alloc = allocationDollars(setup.allocation, startingCash);
  const allocTotalPct =
    setup.allocation.inventoryPct +
    setup.allocation.marketingPct +
    setup.allocation.equipmentPct +
    setup.allocation.savingsPct;
  const operatingPct = Math.max(0, 100 - allocTotalPct);
  const card: BusinessCard = {
    holderName: setup.holderName || companyName || base.category.name,
    style: setup.cardStyle,
    icon: setup.cardIcon,
    last4: cardLast4((companyName || base.category.name) + idea),
    network: "VenturePay",
    loadedAmount: startingCash,
  };

  const setAlloc = (key: keyof CapitalAllocation, value: number) => {
    const others =
      allocTotalPct - setup.allocation[key];
    const capped = Math.min(value, Math.max(0, 100 - others));
    onSetupChange({ ...setup, allocation: { ...setup.allocation, [key]: capped } });
  };

  return (
    <section className="pt-8">
      {/* Stepper */}
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        {[
          [1, "Your idea"],
          [2, `Build your ${base.category.name}`],
          [3, "Make your business card"],
        ].map(([n, label]) => (
          <span key={n} className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                step === n
                  ? "bg-zinc-50 text-zinc-950"
                  : step > (n as number)
                    ? "text-zinc-950"
                    : "border border-[#27272A] text-zinc-400"
              }`}
              style={step > (n as number) ? { background: PROFIT } : undefined}
            >
              {step > (n as number) ? <Check size={14} /> : n}
            </span>
            <span className={step === n ? "font-semibold text-zinc-50" : "text-zinc-400"}>{label}</span>
            {(n as number) < 3 && <span className="mx-1 h-px w-8 bg-[#27272A]" />}
          </span>
        ))}
      </div>

      {step === 2 && (
        <div className="grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <h2 className="flex items-center gap-2 text-3xl font-semibold tracking-tight text-zinc-50">
              <Settings2 size={26} /> Build your {base.category.name.toLowerCase()}
            </h2>
            <p className="mt-2 max-w-2xl text-zinc-400">
              “{idea}” — now the details that decide if it works. Every choice is connected:
              platform fees, supplier quality, product niche, and growth channel all move your
              real cost, demand, and margin. Watch the preview — nothing here is free.
            </p>
            <div className="mt-6 space-y-6">
              {questions.map((question, qi) => (
                <div key={question.id}>
                  <h3 className="font-semibold text-zinc-50">
                    <span className="num text-zinc-400">{qi + 1}.</span> {question.title}
                  </h3>
                  <p className="mt-0.5 text-sm text-zinc-400">{question.subtitle}</p>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {question.options.map((option) => {
                      const active =
                        (setup.selections[question.id] ?? question.options[0].id) === option.id;
                      return (
                        <button
                          type="button"
                          aria-pressed={active}
                          key={option.id}
                          onClick={() =>
                            onSetupChange({
                              ...setup,
                              selections: { ...setup.selections, [question.id]: option.id },
                            })
                          }
                          className={`cursor-pointer rounded-xl border-2 p-4 text-left transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                            active
                              ? "border-emerald-400 bg-emerald-400/10 shadow-[0_0_0_1px_#34d399]"
                              : "border-[#27272A] bg-[#18181B] hover:border-zinc-400"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-zinc-50">{option.label}</span>
                            {active ? <span className="flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-bold text-zinc-950"><Check size={12} /> Selected</span> : <span className="text-[11px] text-zinc-400">Tap to select</span>}
                          </div>
                          <p className="mt-1 text-sm text-zinc-400">{option.detail}</p>
                          <p className="num mt-2 text-xs leading-relaxed text-zinc-400">{option.trade}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-2">
              <Button variant="outline" className="h-12 border-[#27272A]" onClick={onBack}>
                <ArrowLeft size={17} /> Back to idea
              </Button>
              <Button className="h-12 px-8 font-semibold" onClick={onNext}>
                Next: make your business card <ArrowRight size={17} />
              </Button>
            </div>
          </div>

          {/* Live economics preview */}
          <div className="lg:sticky lg:top-6">
            <Card className="border-[#27272A] bg-[#18181B]">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-zinc-50">{companyName || base.category.name}</h3>
                  <Badge variant="secondary">Live economics</Badge>
                </div>
                <p className="mt-1 text-sm text-zinc-400">
                  {effects.productLabel || base.category.product} · via {effects.channelLabel || base.category.channel}
                </p>
                <div className="num mt-4 grid grid-cols-2 gap-2 text-sm">
                  {[
                    ["Market price", money(estimate.basePrice)],
                    ["Weekly buyers", `~${estimate.baseDemand} (cap ${estimate.marketCap})`],
                    ["Fixed costs", `${money(estimate.fixedWeeklyCost)}/wk`],
                    ["Tax on profit", `${(estimate.taxRate * 100).toFixed(0)}%`],
                    ["Elasticity", estimate.elasticity.toFixed(1)],
                    ["Waste rate", `${Math.round(estimate.wasteRate * 100)}% of unsold`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-[#27272A] bg-[#09090B] p-2.5">
                      <div className="text-xs text-zinc-400">{k}</div>
                      <div className="mt-0.5 font-semibold text-zinc-50">{v}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 font-medium text-zinc-200">
                    <Lock size={14} /> Real cost per sale — derived, locked
                  </span>
                  <span className="num font-semibold" style={{ color: estimate.marginPct < 15 ? LOSS : "#FAFAFA" }}>
                    {money(estimate.unitCost)}
                  </span>
                </div>
                <div className="mt-2.5 space-y-1.5">
                  {([
                    ["Materials", estimate.costStack.materials],
                    ["Labor", estimate.costStack.labor],
                    ["Packaging / delivery", estimate.costStack.packaging],
                    ["Fees", estimate.costStack.fees],
                  ] as [string, number][]).map(([k, v]) => (
                    <div key={k} className="flex items-center gap-3 text-sm">
                      <span className="w-36 shrink-0 text-zinc-400">{k}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#27272A]">
                        <div className="h-full rounded-full bg-zinc-400 transition-all duration-300"
                          style={{ width: `${estimate.unitCost > 0 ? (v / estimate.unitCost) * 100 : 0}%` }} />
                      </div>
                      <span className="num w-16 text-right text-zinc-200">{money(v)}</span>
                    </div>
                  ))}
                </div>
                <p className="num mt-3 text-xs text-zinc-400">
                  Gross margin {estimate.marginPct}% · break-even ≈ {estimate.breakEvenUnits ?? "never"} sales/week
                </p>
                <div className="mt-3 space-y-1 border-t border-[#27272A] pt-3">
                  {choices.map((c) => (
                    <p key={c.questionId} className="text-xs text-zinc-400">
                      <span className="text-zinc-400">{c.question}</span>{" "}
                      <b className="text-zinc-200">{c.optionLabel}</b>
                    </p>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-3xl font-semibold tracking-tight text-zinc-50">
              <CreditCard size={26} /> Make your business card
            </h2>
            <p className="mt-2 max-w-xl text-zinc-400">
              Your card is loaded with <b className="num text-zinc-50">{money(startingCash)}</b> of fake
              money — your starting capital. Design it, then decide what the money does before Week 1.
              Spend it all and you start with no runway. Save it all and you start with nothing to sell.
            </p>

            <label className="mt-6 block max-w-md">
              <span className="mb-1.5 block text-sm font-medium text-zinc-200">Name on card</span>
              <input
                value={setup.holderName}
                onChange={(e) => onSetupChange({ ...setup, holderName: e.target.value.slice(0, 40) })}
                placeholder={companyName || base.category.name}
                className="w-full rounded-xl border border-[#27272A] bg-[#18181B] px-4 py-3 uppercase text-zinc-50 outline-none placeholder:normal-case placeholder:text-zinc-400 focus:border-zinc-500"
              />
            </label>

            <div className="mt-5">
              <span className="mb-2 block text-sm font-medium text-zinc-200">Card style</span>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CARD_STYLES) as CardStyleId[]).map((id) => (
                  <button
                    type="button" aria-pressed={setup.cardStyle === id}
                    key={id}
                    onClick={() => onSetupChange({ ...setup, cardStyle: id })}
                    className={`flex cursor-pointer items-center gap-2 rounded-full border-2 px-3 py-1.5 text-sm ${
                      setup.cardStyle === id
                        ? "border-emerald-400 bg-emerald-400/10 text-zinc-50"
                        : "border-[#27272A] text-zinc-300 hover:border-zinc-500"
                    }`}
                  >
                    <span className="h-4 w-7 rounded" style={{ background: CARD_STYLES[id].background }} />
                    {CARD_STYLES[id].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <span className="mb-2 block text-sm font-medium text-zinc-200">Card icon</span>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CARD_ICONS) as CardIconId[]).map((id) => {
                  const { Icon, label } = CARD_ICONS[id];
                  return (
                    <button
                      type="button" aria-pressed={setup.cardIcon === id}
                      key={id}
                      onClick={() => onSetupChange({ ...setup, cardIcon: id })}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-sm ${
                        setup.cardIcon === id
                          ? "border-emerald-400 bg-emerald-400/10 text-zinc-50"
                          : "border-[#27272A] text-zinc-300 hover:border-zinc-500"
                      }`}
                    >
                      <Icon size={15} /> {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-2">
              <Button variant="outline" className="h-12 border-[#27272A]" onClick={onBack}>
                <ArrowLeft size={17} /> Back to business setup
              </Button>
              <Button className="h-12 px-8 font-semibold" disabled={busy} onClick={onLaunch}>
                <Play size={17} /> {busy ? "Issuing card…" : `Load ${money(startingCash)} & launch Week 1`}
              </Button>
            </div>
            {error && <p className="mt-3 text-sm" style={{ color: LOSS }}>{error}</p>}
          </div>

          <div className="flex flex-col items-center gap-5 lg:sticky lg:top-6">
            <BusinessCardVisual
              large
              card={card}
              companyName={companyName || base.category.name}
              backLines={[
                `Opening inventory: ${money(alloc.inventory)}`,
                `Launch marketing: ${money(alloc.marketing)}`,
                `Equipment: ${money(alloc.equipment)}`,
                `Savings reserve: ${money(alloc.savings)} · Operating: ${money(alloc.operating)}`,
              ]}
            />

            <Card className="w-full border-[#27272A] bg-[#18181B]">
              <CardContent className="p-5">
                <h3 className="font-semibold text-zinc-50">
                  What does the {money(startingCash)} do?
                </h3>
                <p className="mt-1 text-sm text-zinc-400">
                  Allocate before Week 1. Every choice is real: inventory can waste,
                  marketing decays, equipment lifts rating, savings earns interest.
                </p>
                <div className="mt-4 space-y-5">
                  {([
                    ["inventoryPct", <Package key="i" size={16} />, "Opening inventory", alloc.inventory,
                      `≈ ${estimate.unitCost > 0 ? Math.floor(alloc.inventory / estimate.unitCost) : 0} units ready to sell Week 1 — unsold units waste at ${Math.round(estimate.wasteRate * 100)}%`],
                    ["marketingPct", <Megaphone key="m" size={16} />, "Launch marketing", alloc.marketing,
                      "Prepaid brand boost to demand, decays ~40%/week"],
                    ["equipmentPct", <Wrench key="e" size={16} />, "Equipment & tools", alloc.equipment,
                      "Better tools → higher rating and demand from day one"],
                    ["savingsPct", <PiggyBank key="s" size={16} />, "Savings reserve", alloc.savings,
                      "Stays as cash, earns 0.15%/week, is your runway"],
                  ] as [keyof CapitalAllocation, React.ReactNode, string, number, string][]).map(
                    ([key, icon, label, dollars, note]) => (
                      <div key={key}>
                        <div className="mb-1.5 flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2 font-medium text-zinc-200">{icon} {label}</span>
                          <span className="num text-zinc-100">
                            {setup.allocation[key]}% · {money(dollars)}
                          </span>
                        </div>
                        <Slider
                          min={0}
                          max={startingCash}
                          step={Math.max(1, Math.round(startingCash / 100))}
                          value={[dollars]}
                          onValueChange={(v) => {
                            const d = Array.isArray(v) ? v[0] : v;
                            setAlloc(key, startingCash > 0 ? (d / startingCash) * 100 : 0);
                          }}
                        />
                        <div className="num mt-1 flex justify-between text-[11px] text-zinc-400">
                          <span>$0</span><span>max {money(startingCash)}</span>
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">{note}</p>
                      </div>
                    ),
                  )}
                </div>
                <div className="num mt-4 flex items-center justify-between rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2.5 text-sm">
                  <span className="flex items-center gap-2 text-zinc-300">
                    <Wallet size={15} /> Operating cash left
                  </span>
                  <b style={{ color: alloc.operating < estimate.fixedWeeklyCost * 2 ? LOSS : PROFIT }}>
                    {operatingPct}% · {money(alloc.operating)}
                  </b>
                </div>
                {alloc.operating < estimate.fixedWeeklyCost * 2 && (
                  <p className="mt-2 text-xs text-amber-500">
                    Operating cash under 2 weeks of fixed costs ({money(estimate.fixedWeeklyCost)}/wk).
                    One bad week and you are in the Bank tab borrowing.
                  </p>
                )}
                {setup.allocation.inventoryPct === 0 && (
                  <p className="mt-2 text-xs text-amber-500">
                    Zero opening inventory: Week 1 you must order stock from operating cash before anyone can buy.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </section>
  );
}
