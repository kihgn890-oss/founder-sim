"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarClock,
  CreditCard,
  Gauge,
  Landmark,
  PiggyBank,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
} from "lucide-react";
import {
  LOAN_PRODUCTS,
  amortization,
  applyBankAction,
  creditBand,
  productById,
  termPayment,
  totalDebt,
  weeklyInterest,
} from "@/lib/bank";
import type { CompanyState, LoanProductId } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { BusinessCardVisual } from "./business-card";

const PROFIT = "#10B981";
const LOSS = "#F43F5E";
const money = (n: number) =>
  `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export function BankTab({
  state,
  onStateChange,
}: {
  state: CompanyState;
  onStateChange: (s: CompanyState) => void;
}) {
  const bank = state.bank;
  const debt = totalDebt(bank);
  const interest = weeklyInterest(bank);
  const utilization = bank.creditLimit > 0 ? debt / bank.creditLimit : 0;
  const band = creditBand(bank.creditScore);
  const weeksLeft = Math.max(1, state.maxWeeks - state.week + 1);
  const scheduled = termPayment(bank, weeksLeft);
  const seasonOver = state.week > state.maxWeeks || state.isBankrupt;

  const [product, setProduct] = useState<LoanProductId>("credit-line");
  const [mode, setMode] = useState<"borrow" | "repay">("borrow");
  const [amount, setAmount] = useState(300);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const selected = productById(product);
  const facilityCap = bank.creditLimit * selected.maxShare;
  const maxBorrow = Math.max(
    0,
    Math.floor(Math.min(bank.creditLimit - debt, facilityCap - bank.facilities[product])),
  );
  const maxRepay = Math.max(0, Math.floor(Math.min(bank.facilities[product], state.cash)));
  const maxAmount = mode === "borrow" ? maxBorrow : maxRepay;
  const clampedAmount = Math.min(amount, Math.max(maxAmount, 0));

  const amort = useMemo(
    () =>
      product === "term-loan" && mode === "borrow" && clampedAmount > 0
        ? amortization(clampedAmount, Math.min(weeksLeft, 12))
        : [],
    [product, mode, clampedAmount, weeksLeft],
  );
  const amortInterest = amort.reduce((s, r) => s + r.interest, 0);

  function confirmAction() {
    const result = applyBankAction(state, { type: mode, product, amount: clampedAmount });
    setConfirmOpen(false);
    if (result.error) {
      setNotice({ ok: false, text: result.error });
      return;
    }
    onStateChange(result.state);
    setNotice({ ok: true, text: result.message ?? "Done." });
  }

  const warnings: { level: "danger" | "warning"; text: string }[] = [];
  if (bank.facilities.overdraft > 0)
    warnings.push({ level: "danger", text: `Overdraft balance ${money(bank.facilities.overdraft)} at 0.9%/week — repay this before anything else.` });
  if (utilization > 0.8)
    warnings.push({ level: "danger", text: `Credit utilization ${(utilization * 100).toFixed(0)}% — your score is bleeding and one bad week ends the business.` });
  else if (utilization > 0.5)
    warnings.push({ level: "warning", text: `Credit utilization ${(utilization * 100).toFixed(0)}% — above 50% starts hurting your score.` });
  if (scheduled > 0 && state.cash < scheduled * 2)
    warnings.push({ level: "warning", text: `Term loan payment ${money(scheduled)} auto-leaves next week. Cash covers ${(state.cash / Math.max(scheduled, 1)).toFixed(1)} payments.` });
  if (bank.missedPayments > 0)
    warnings.push({ level: "danger", text: `${bank.missedPayments} missed term payment(s) on record. Score remembers.` });
  if (state.cash < state.fixedCostWeekly * 2 && debt === 0)
    warnings.push({ level: "warning", text: "Cash under 2 weeks of fixed costs and no debt — borrowing is an option, shrinking costs is better." });

  const ledger = [...bank.ledger].reverse();

  return (
    <div className="space-y-3">
      {/* Account overview */}
      <section className="grid w-full gap-3 lg:grid-cols-2">
        <Card className="border-[#27272A] bg-[#18181B]">
          <CardContent className="flex flex-col items-center p-5">
            <BusinessCardVisual
              card={state.card}
              companyName={state.name}
              balance={state.cash}
              backLines={[
                `Savings reserve: ${money(bank.savingsBalance)} (earns 0.15%/wk)`,
                `Equipment value: ${money(bank.equipmentValue)}`,
                `Credit limit: ${money(bank.creditLimit)} · score ${bank.creditScore}`,
                `Total interest paid so far: ${money(bank.totalInterestPaid)}`,
              ]}
            />
            <div className="mt-3 grid w-full grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-lg border border-[#27272A] bg-[#09090B] p-2.5">
                <div className="text-xs text-zinc-400">Cash</div>
                <div className="num font-semibold" style={{ color: state.cash < 0 ? LOSS : "#FAFAFA" }}>{money(state.cash)}</div>
              </div>
              <div className="rounded-lg border border-[#27272A] bg-[#09090B] p-2.5">
                <div className="text-xs text-zinc-400">Total debt</div>
                <div className="num font-semibold" style={{ color: debt > 0 ? LOSS : "#FAFAFA" }}>{money(debt)}</div>
              </div>
              <div className="rounded-lg border border-[#27272A] bg-[#09090B] p-2.5">
                <div className="text-xs text-zinc-400">Net worth</div>
                <div className="num font-semibold" style={{ color: state.cash - debt >= state.startingCash ? PROFIT : "#FAFAFA" }}>
                  {money(state.cash - debt)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3">
          {/* Credit score */}
          <Card className="border-[#27272A] bg-[#18181B]">
            <CardContent className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-sm text-zinc-400">
                    <Gauge size={16} /> Credit score
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="num text-4xl font-semibold" style={{ color: band.color }}>
                      {bank.creditScore}
                    </span>
                    <Badge style={{ background: band.color, color: "#09090B" }}>{band.label}</Badge>
                  </div>
                  <p className="mt-1 max-w-sm text-sm text-zinc-400">{band.blurb}</p>
                </div>
                <div className="min-w-52 flex-1">
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>Utilization</span>
                    <span className="num">{money(debt)} / {money(bank.creditLimit)} · {(utilization * 100).toFixed(0)}%</span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#27272A]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, utilization * 100)}%`,
                        background: utilization > 0.8 ? LOSS : utilization > 0.5 ? "#F59E0B" : PROFIT,
                      }}
                    />
                  </div>
                  <div className="num mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-400">
                    <span>Interest / week: <b className="text-zinc-50">{money(interest)}</b></span>
                    <span>Interest paid total: <b className="text-zinc-50">{money(bank.totalInterestPaid)}</b></span>
                    <span>Borrowed total: <b className="text-zinc-50">{money(bank.totalBorrowed)}</b></span>
                    <span>Repaid total: <b className="text-zinc-50">{money(bank.totalRepaid)}</b></span>
                  </div>
                </div>
              </div>
              {/* Score scale */}
              <div className="relative mt-4 h-2 rounded-full bg-gradient-to-r from-[#F43F5E] via-[#F59E0B] to-[#10B981]">
                <div
                  className="absolute -top-1 h-4 w-1.5 rounded bg-zinc-50 shadow transition-all duration-500"
                  style={{ left: `calc(${((bank.creditScore - 300) / 550) * 100}% - 3px)` }}
                />
              </div>
              <div className="num mt-1 flex justify-between text-[11px] text-zinc-400">
                <span>300</span><span>580 Fair</span><span>670 Good</span><span>740 Excellent</span><span>850</span>
              </div>
            </CardContent>
          </Card>

          {/* Savings + scheduled */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Card className="border-[#27272A] bg-[#18181B]">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-sm text-zinc-400">
                  <PiggyBank size={16} /> Savings reserve
                </div>
                <div className="num mt-1 text-2xl font-semibold text-zinc-50">{money(bank.savingsBalance)}</div>
                <p className="mt-1 text-xs text-zinc-400">
                  Earmarked inside your cash at setup. Earns 0.15%/week. It is runway, not spending money.
                </p>
              </CardContent>
            </Card>
            <Card className="border-[#27272A] bg-[#18181B]">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-sm text-zinc-400">
                  <CalendarClock size={16} /> Next scheduled payment
                </div>
                <div className="num mt-1 text-2xl font-semibold text-zinc-50">
                  {scheduled > 0 ? money(scheduled + bank.facilities["term-loan"] * 0.0035) : "—"}
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  {scheduled > 0
                    ? `Term loan principal ${money(scheduled)} + interest, auto-paid when you execute Week ${state.week}.`
                    : "No term loan. Nothing auto-leaves your account."}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {warnings.length > 0 && (
        <section className="space-y-2">
          {warnings.map((w) => (
            <p
              key={w.text}
              className="flex items-start gap-2 rounded-xl border p-3 text-sm"
              style={{
                borderColor: w.level === "danger" ? LOSS : "#F59E0B",
                color: w.level === "danger" ? "#FDA4AF" : "#FCD34D",
                background: "#18181B",
              }}
            >
              {w.level === "danger" ? <ShieldAlert size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
              {w.text}
            </p>
          ))}
        </section>
      )}

      {/* Loan products */}
      <section>
        <h3 className="mb-2 flex items-center gap-2 font-semibold text-zinc-50">
          <Landmark size={17} /> Loan products
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          {LOAN_PRODUCTS.map((p) => {
            const balance = bank.facilities[p.id];
            const cap = bank.creditLimit * p.maxShare;
            const active = product === p.id;
            return (
              <button
                type="button" aria-pressed={active}
                key={p.id}
                onClick={() => { setProduct(p.id); setNotice(null); }}
                className={`cursor-pointer rounded-2xl border-2 p-4 text-left transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  active ? "border-emerald-400 bg-emerald-400/10 shadow-[0_0_0_1px_#34d399]" : "border-[#27272A] bg-[#18181B] hover:border-zinc-400"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-50">{p.name}</span>
                  <Badge variant="outline" className="num border-[#27272A] text-zinc-300">
                    {(p.weeklyRate * 100).toFixed(2)}%/wk · {p.apr}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-zinc-400">{p.tagline}</p>
                <div className="num mt-3 flex items-baseline justify-between text-sm">
                  <span className="text-zinc-400">Balance</span>
                  <span className="text-lg font-semibold" style={{ color: balance > 0 ? LOSS : "#FAFAFA" }}>
                    {money(balance)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#27272A]">
                  <div className="h-full rounded-full" style={{ width: `${cap > 0 ? Math.min(100, (balance / cap) * 100) : 0}%`, background: balance > 0 ? LOSS : PROFIT }} />
                </div>
                <div className="num mt-1 flex justify-between text-[11px] text-zinc-400">
                  <span>facility cap {money(cap)}</span>
                  <span>interest {money(balance * p.weeklyRate)}/wk</span>
                </div>
                <ul className="mt-3 space-y-1 text-xs text-zinc-400">
                  {p.features.map((f) => <li key={f}>· {f}</li>)}
                </ul>
                <p className="mt-2 flex gap-1.5 text-xs text-amber-500">
                  <TrendingDown size={13} className="mt-0.5 shrink-0" /> {p.warning}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Borrow / repay */}
      <Card className="border-[#27272A] bg-[#18181B]">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base text-zinc-50">
            <CreditCard size={17} /> {selected.name} — borrow or repay
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            {(["borrow", "repay"] as const).map((m) => (
              <button
                type="button" aria-pressed={mode === m}
                key={m}
                onClick={() => setMode(m)}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  mode === m ? "bg-zinc-50 text-zinc-950" : "border border-[#27272A] text-zinc-300 hover:border-zinc-500"
                }`}
              >
                {m === "borrow" ? <ArrowDownCircle size={16} /> : <ArrowUpCircle size={16} />}
                {m === "borrow" ? "Borrow" : "Repay"}
              </button>
            ))}
          </div>

          {product === "overdraft" && mode === "borrow" ? (
            <p className="rounded-lg border border-[#27272A] bg-[#09090B] p-3 text-sm text-zinc-400">
              Overdraft cannot be drawn manually. It only covers negative cash automatically — at 0.9%/week.
              If you need money, use the Credit Line (0.5%) or a Term Loan (0.35%).
            </p>
          ) : maxAmount <= 0 ? (
            <p className="rounded-lg border border-[#27272A] bg-[#09090B] p-3 text-sm text-zinc-400">
              {mode === "borrow"
                ? `No headroom on ${selected.name}. Limit ${money(bank.creditLimit)}, debt ${money(debt)}, facility cap ${money(facilityCap)}.`
                : bank.facilities[product] <= 0
                  ? `No balance on ${selected.name}. Nothing to repay — good.`
                  : "No cash available to repay with. Earn first."}
            </p>
          ) : (
            <>
              <div>
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium text-zinc-200">Amount</span>
                  <span className="num text-lg font-semibold text-zinc-50">{money(clampedAmount)}</span>
                </div>
                <Slider
                  min={0}
                  max={maxAmount}
                  step={10}
                  value={[clampedAmount]}
                  onValueChange={(v) => setAmount(Array.isArray(v) ? v[0] : v)}
                />
                <div className="num mt-1 flex justify-between text-xs text-zinc-400">
                  <span>$0</span>
                  <span>max {money(maxAmount)}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[100, 300, 500, 1000].filter((n) => n <= maxAmount).map((n) => (
                    <button key={n} onClick={() => setAmount(n)} className="num rounded-full border border-[#27272A] px-3 py-1 text-xs text-zinc-300 hover:border-zinc-500">
                      {money(n)}
                    </button>
                  ))}
                  <button onClick={() => setAmount(maxAmount)} className="rounded-full border border-[#27272A] px-3 py-1 text-xs text-zinc-300 hover:border-zinc-500">
                    Max
                  </button>
                </div>
              </div>

              <div className="num grid gap-2 rounded-lg border border-[#27272A] bg-[#09090B] p-3 text-sm text-zinc-400 sm:grid-cols-3">
                <span>Cash after: <b className="text-zinc-50">{money(state.cash + (mode === "borrow" ? clampedAmount : -clampedAmount))}</b></span>
                <span>Debt after: <b className="text-zinc-50">{money(debt + (mode === "borrow" ? clampedAmount : -clampedAmount))}</b></span>
                <span>
                  {mode === "borrow"
                    ? <>Interest: <b style={{ color: LOSS }}>{money(clampedAmount * selected.weeklyRate)}/week</b></>
                    : <>Interest saved: <b style={{ color: PROFIT }}>{money(clampedAmount * selected.weeklyRate)}/week</b></>}
                </span>
              </div>

              {amort.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-[#27272A]">
                  <div className="border-b border-[#27272A] bg-[#09090B] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    Repayment schedule — {amort.length} weekly payments · total interest {money(amortInterest)}
                  </div>
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <thead className="text-zinc-400"><tr>
                      <th className="px-3 py-2 font-medium">Week</th>
                      <th className="px-3 py-2 text-right font-medium">Payment</th>
                      <th className="px-3 py-2 text-right font-medium">Interest</th>
                      <th className="px-3 py-2 text-right font-medium">Principal</th>
                      <th className="px-3 py-2 text-right font-medium">Balance</th>
                    </tr></thead>
                    <tbody>
                      {amort.map((r) => (
                        <tr key={r.week} className="border-t border-[#27272A]">
                          <td className="num px-3 py-1.5 text-zinc-400">W{state.week + r.week - 1}</td>
                          <td className="num px-3 py-1.5 text-right text-zinc-50">{money(r.payment)}</td>
                          <td className="num px-3 py-1.5 text-right" style={{ color: LOSS }}>{money(r.interest)}</td>
                          <td className="num px-3 py-1.5 text-right text-zinc-300">{money(r.principal)}</td>
                          <td className="num px-3 py-1.5 text-right text-zinc-300">{money(r.balanceAfter)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <Button
                className="h-11 w-full font-semibold"
                disabled={seasonOver || clampedAmount <= 0}
                onClick={() => setConfirmOpen(true)}
              >
                {mode === "borrow" ? `Borrow ${money(clampedAmount)}` : `Repay ${money(clampedAmount)}`} — {selected.name}
              </Button>
            </>
          )}

          {notice && (
            <p className="flex items-center gap-2 text-sm" style={{ color: notice.ok ? PROFIT : LOSS }}>
              {notice.ok ? <ShieldCheck size={15} /> : <AlertTriangle size={15} />} {notice.text}
            </p>
          )}
          {seasonOver && (
            <p className="text-sm text-zinc-400">Season over — account is read-only. Start a new idea to borrow again.</p>
          )}
        </CardContent>
      </Card>

      {/* Ledger */}
      <Card className="border-[#27272A] bg-[#18181B]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base text-zinc-50">
            Transaction history <span className="num text-sm font-normal text-zinc-400">({ledger.length} entries)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 pb-2">
          <div className="max-h-[480px] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-[#18181B] text-zinc-400"><tr>
                <th className="px-4 py-2.5 font-medium">When</th>
                <th className="px-4 py-2.5 font-medium">Transaction</th>
                <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Cash</th>
                <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Debt</th>
              </tr></thead>
              <tbody>
                {ledger.map((e) => (
                  <tr key={e.id} className="border-t border-[#27272A]">
                    <td className="num whitespace-nowrap px-4 py-2.5 text-zinc-400">
                      {e.week === 0 ? "Setup" : `Week ${e.week}`}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="text-zinc-100">{e.label}</div>
                      {e.detail && <div className="text-xs text-zinc-400">{e.detail}</div>}
                    </td>
                    <td
                      className="num whitespace-nowrap px-4 py-2.5 text-right font-medium"
                      style={{ color: e.amount > 0 ? PROFIT : e.amount < 0 ? LOSS : "#A1A1AA" }}
                    >
                      {e.amount > 0 ? "+" : ""}{money(e.amount)}
                    </td>
                    <td className="num hidden whitespace-nowrap px-4 py-2.5 text-right text-zinc-400 sm:table-cell">{money(e.cashAfter)}</td>
                    <td className="num hidden whitespace-nowrap px-4 py-2.5 text-right text-zinc-400 sm:table-cell">{money(e.debtAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Confirmation */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="border-[#27272A] bg-[#18181B] text-zinc-50">
          <DialogHeader>
            <DialogTitle>
              Confirm {mode === "borrow" ? "borrowing" : "repayment"} — {money(clampedAmount)}
            </DialogTitle>
            <DialogDescription className="text-zinc-400">
              {mode === "borrow" ? (
                <>
                  {selected.name} at {(selected.weeklyRate * 100).toFixed(2)}%/week ({selected.apr}).
                  Interest on this draw: <span className="num">{money(clampedAmount * selected.weeklyRate)}/week</span>,
                  compounding into your balance.
                  {product === "term-loan" && (
                    <> Weekly auto-payment ≈ <span className="num">{money(amort[0]?.payment ?? 0)}</span> for {amort.length} weeks,
                    total interest <span className="num">{money(amortInterest)}</span>. Miss a payment and your credit score drops 35 points.</>
                  )}
                  {" "}Debt after: <span className="num">{money(debt + clampedAmount)}</span> of {money(bank.creditLimit)} limit.
                </>
              ) : (
                <>
                  Paying down {selected.name}. Cash after: <span className="num">{money(state.cash - clampedAmount)}</span>,
                  debt after: <span className="num">{money(debt - clampedAmount)}</span>.
                  You save <span className="num">{money(clampedAmount * selected.weeklyRate)}/week</span> in interest
                  and your credit score goes up.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <DialogClose render={<Button variant="outline" className="h-11 flex-1 border-[#27272A]" />}>
              Cancel
            </DialogClose>
            <Button className="h-11 flex-1 font-semibold" onClick={confirmAction}>
              {mode === "borrow" ? "Yes, borrow it" : "Yes, repay it"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
