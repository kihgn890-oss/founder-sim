"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Crown, Flame, Gem, Leaf, Rocket, Wifi, Zap } from "lucide-react";
import type { BusinessCard, CardIconId, CardStyleId } from "@/lib/types";

export const CARD_STYLES: Record<
  CardStyleId,
  { label: string; background: string; accent: string; text: string }
> = {
  obsidian: { label: "Obsidian", background: "linear-gradient(135deg,#09090B 0%,#27272A 55%,#18181B 100%)", accent: "#FAFAFA", text: "#FAFAFA" },
  emerald: { label: "Emerald", background: "linear-gradient(135deg,#022C22 0%,#065F46 55%,#10B981 130%)", accent: "#A7F3D0", text: "#ECFDF5" },
  royal: { label: "Royal", background: "linear-gradient(135deg,#1E1B4B 0%,#4338CA 60%,#7C3AED 120%)", accent: "#C7D2FE", text: "#EEF2FF" },
  sunset: { label: "Sunset", background: "linear-gradient(135deg,#431407 0%,#C2410C 55%,#F59E0B 125%)", accent: "#FDE68A", text: "#FFF7ED" },
  arctic: { label: "Arctic", background: "linear-gradient(135deg,#E4E4E7 0%,#A1A1AA 60%,#71717A 120%)", accent: "#18181B", text: "#09090B" },
  crimson: { label: "Crimson", background: "linear-gradient(135deg,#2A0A12 0%,#881337 55%,#F43F5E 130%)", accent: "#FECDD3", text: "#FFF1F2" },
};

export const CARD_ICONS: Record<CardIconId, { label: string; Icon: typeof Rocket }> = {
  rocket: { label: "Rocket", Icon: Rocket },
  crown: { label: "Crown", Icon: Crown },
  zap: { label: "Bolt", Icon: Zap },
  gem: { label: "Gem", Icon: Gem },
  flame: { label: "Flame", Icon: Flame },
  leaf: { label: "Leaf", Icon: Leaf },
};

const money = (n: number) =>
  `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

/** Beautiful flippable business card. Click to flip: front = design, back = loaded fake money + allocation summary. */
export function BusinessCardVisual({
  card,
  companyName,
  balance,
  backLines,
  large = false,
}: {
  card: BusinessCard;
  companyName: string;
  balance?: number;
  backLines?: string[];
  large?: boolean;
}) {
  const [flipped, setFlipped] = useState(false);
  const style = CARD_STYLES[card.style];
  const { Icon } = CARD_ICONS[card.icon];
  return (
    <div
      className={`w-full cursor-pointer [perspective:1200px] ${large ? "max-w-md" : "max-w-sm"}`}
      onClick={() => setFlipped((f) => !f)}
      title="Click to flip"
      role="button"
      aria-label="Business card, click to flip"
    >
      <motion.div
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="relative aspect-[1.586] w-full [transform-style:preserve-3d]"
      >
        {/* Front */}
        <div
          className="absolute inset-0 overflow-hidden rounded-2xl border border-white/15 shadow-2xl [backface-visibility:hidden]"
          style={{ background: style.background, color: style.text }}
        >
          <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 -left-10 h-48 w-48 rounded-full bg-black/25 blur-2xl" />
          <div className="relative flex h-full flex-col justify-between p-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 font-semibold tracking-tight">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 backdrop-blur">
                    <Icon size={17} />
                  </span>
                  {companyName || "Your Business"}
                </div>
                <div className="mt-1 text-[11px] uppercase tracking-[0.2em] opacity-70">
                  Business Debit · VentureSim Bank
                </div>
              </div>
              <Wifi size={20} className="rotate-90 opacity-80" />
            </div>
            <div className="flex items-center gap-3">
              <div className="h-9 w-12 rounded-md bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 shadow-inner">
                <div className="mx-auto mt-[13px] h-px w-8 bg-amber-800/50" />
                <div className="mx-auto mt-[5px] h-px w-8 bg-amber-800/50" />
              </div>
              <div className="num text-lg tracking-[0.18em]">
                •••• •••• •••• {card.last4}
              </div>
            </div>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] opacity-60">Card holder</div>
                <div className="font-medium uppercase tracking-wide">{card.holderName || "FOUNDER"}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-[0.2em] opacity-60">
                  {balance !== undefined ? "Balance" : "Loaded"}
                </div>
                <div className="num text-xl font-semibold">{money(balance ?? card.loadedAmount)}</div>
              </div>
              <div className="font-bold italic tracking-tight" style={{ color: style.accent }}>
                {card.network}
              </div>
            </div>
          </div>
        </div>
        {/* Back */}
        <div
          className="absolute inset-0 overflow-hidden rounded-2xl border border-white/15 shadow-2xl [backface-visibility:hidden] [transform:rotateY(180deg)]"
          style={{ background: style.background, color: style.text }}
        >
          <div className="mt-5 h-11 w-full bg-black/70" />
          <div className="p-5">
            <div className="flex items-center justify-between text-xs opacity-80">
              <span className="num tracking-[0.18em]">•••• {card.last4}</span>
              <span>Fake money · real lessons</span>
            </div>
            <div className="mt-4 space-y-1.5 text-sm">
              {(backLines ?? [
                `Loaded with ${money(card.loadedAmount)} starting capital`,
                "Spend it on inventory, marketing, equipment — or save it",
                "Every dollar is tracked in the Bank tab ledger",
              ]).map((line) => (
                <p key={line} className="flex gap-2">
                  <span style={{ color: style.accent }}>›</span> {line}
                </p>
              ))}
            </div>
            <p className="mt-4 text-[11px] opacity-60">
              VentureSim Bank is a simulator. No real money, no real debt, real bankruptcy lessons.
            </p>
          </div>
        </div>
      </motion.div>
      <p className="mt-2 text-center text-xs text-zinc-400">Click card to flip</p>
    </div>
  );
}
