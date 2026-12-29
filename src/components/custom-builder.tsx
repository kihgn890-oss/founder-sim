"use client";

import { Clock, Hammer, MapPin, Sparkles, Tag, Users, Wallet } from "lucide-react";
import type { CustomBusinessInput } from "@/lib/types";

const inputCls =
  "w-full rounded-xl border border-[#27272A] bg-[#18181B] px-4 py-3 text-zinc-50 outline-none placeholder:text-zinc-400 focus:border-zinc-500";
const labelCls = "mb-1.5 flex items-center gap-1.5 text-sm font-medium text-zinc-200";

/** "Build it your way" — free-form description of the user's OWN business.
 *  Every keystroke recalculates demand/supply/cost in the preview panel. */
export function CustomBuilder({
  value,
  onChange,
  onAiRecalculate,
  aiBusy,
  aiNote,
}: {
  value: CustomBusinessInput;
  onChange: (c: CustomBusinessInput) => void;
  onAiRecalculate: () => void;
  aiBusy: boolean;
  aiNote: string;
}) {
  const set = (patch: Partial<CustomBusinessInput>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-3">
      <label className="block">
        <span className={labelCls}><Sparkles size={14} /> What do you sell?</span>
        <input value={value.sell} onChange={(e) => set({ sell: e.target.value })}
          placeholder="Handmade phone cases with anime art" className={inputCls} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}><Users size={14} /> Who buys it?</span>
          <input value={value.buyers} onChange={(e) => set({ buyers: e.target.value })}
            placeholder="Students at my school who love anime" className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}><MapPin size={14} /> Where / how do you sell?</span>
          <input value={value.whereHow} onChange={(e) => set({ whereHow: e.target.value })}
            placeholder="Instagram DMs + school hallway" className={inputCls} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}><Tag size={14} /> Your price guess (optional $)</span>
          <input type="number" min={0} step="0.5"
            value={value.priceGuess ?? ""}
            onChange={(e) => set({ priceGuess: e.target.value ? Number(e.target.value) : undefined })}
            placeholder="AI checks it against the market" className={inputCls} />
          <span className="mt-1 block text-xs text-zinc-400">A guess, not a setting — the market price is calculated, and cost is locked.</span>
        </label>
        <label className="block">
          <span className={labelCls}><Clock size={14} /> Hours per week you can spend: <span className="num text-zinc-50">{value.hoursPerWeek}h</span></span>
          <input aria-label="Hours per week you can spend" type="range" min={1} max={60} value={value.hoursPerWeek}
            onChange={(e) => set({ hoursPerWeek: Number(e.target.value) })}
            className="w-full accent-zinc-50" />
          <span className="mt-1 block text-xs text-zinc-400">Your time is your supply capacity. Less time = fewer units you can make/serve.</span>
        </label>
      </div>
      <label className="block">
        <span className={labelCls}><Hammer size={14} /> How do you make / source it?</span>
        <input value={value.sourcing} onChange={(e) => set({ sourcing: e.target.value })}
          placeholder="I print them myself at home / wholesale supplier / dropshipping from AliExpress" className={inputCls} />
      </label>
      <label className="block">
        <span className={labelCls}><Wallet size={14} /> Your starting situation</span>
        <textarea value={value.startingSituation} rows={2}
          onChange={(e) => set({ startingSituation: e.target.value })}
          placeholder="I already have 800 Instagram followers and a printer at home. No experience selling yet."
          className={inputCls} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onAiRecalculate} disabled={aiBusy || !value.sell.trim()}
          className="rounded-lg bg-zinc-50 px-4 py-2.5 text-sm font-semibold text-zinc-950 disabled:opacity-40">
          {aiBusy ? "AI is calculating…" : "🤖 Recalculate with AI"}
        </button>
        <span aria-live="polite" className="text-xs text-zinc-400">
          {aiNote || "Numbers update live as you type. AI recalculation reads your full description and explains demand & supply."}
        </span>
      </div>
    </div>
  );
}
