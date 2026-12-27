"use client";

import { useMemo, useState } from "react";
import { Calculator, Coins } from "lucide-react";

export type CalculatorProduct = { id: string; label: string; dailyPct: number };

const DEFAULT_PRODUCTS: CalculatorProduct[] = [
  { id: "staking", label: "USDT Flexible Staking", dailyPct: 0.05 },
  { id: "mining", label: "BTC Hash Pro Cloud Mining", dailyPct: 1.15 },
  { id: "doge", label: "DogeHash Turbo Mining", dailyPct: 1.4 },
  { id: "bots", label: "Recoverly Auto Bot", dailyPct: 2.4 },
];

export function IncomeCalculator({
  embedded = false,
  products,
  defaultProduct,
}: {
  embedded?: boolean;
  /** Optional feature-specific products. Defaults to the general product mix. */
  products?: CalculatorProduct[];
  defaultProduct?: string;
}) {
  const list = products && products.length > 0 ? products : DEFAULT_PRODUCTS;
  const initialId = defaultProduct && list.some((p) => p.id === defaultProduct) ? defaultProduct : list[0].id;
  const [amount, setAmount] = useState(1000);
  const [product, setProduct] = useState(initialId);
  const [days, setDays] = useState(30);
  const selected = list.find((p) => p.id === product) ?? list[0];
  const calc = useMemo(() => {
    const safeAmount = Math.max(0, Number(amount) || 0);
    const safeDays = Math.max(1, Math.min(365, Number(days) || 1));
    const daily = (safeAmount * selected.dailyPct) / 100;
    return { daily, monthly: daily * 30, total: daily * safeDays, payout: safeAmount + daily * safeDays };
  }, [amount, days, selected.dailyPct]);

  const body = (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="neon-card space-y-4 p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Calculator className="h-4 w-4 text-brand-bright" /> Configure your projection
        </h2>
        <label className="block">
          <span className="label">Product</span>
          <select className="input" value={product} onChange={(e) => setProduct(e.target.value)}>
            {list.map((p) => (
              <option key={p.id} value={p.id} className="bg-ink-900">
                {p.label} — {p.dailyPct.toFixed(2)}%/day
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Allocation (USD)</span>
          <input type="number" min={10} step={10} className="input font-mono" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="label">Duration (days)</span>
          <input type="number" min={1} max={365} className="input font-mono" value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </label>
        <p className="text-[11px] leading-relaxed text-slate-500">
          Illustrative projection based on published daily rates. Actual rewards depend on the plan you activate and platform settings.
        </p>
      </div>
      <div className="balance-hero flex flex-col justify-between p-6 sm:p-8">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">Estimated income</p>
          <p className="mt-4 font-mono text-4xl font-bold text-white">${calc.daily.toFixed(2)}</p>
          <p className="text-xs text-white/75">
            per day · {selected.dailyPct.toFixed(2)}% · {selected.label}
          </p>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <div className="balance-action">
            <span className="text-[10px] uppercase tracking-wider text-white/75">30-day income</span>
            <span className="font-mono text-sm font-bold text-white">${calc.monthly.toFixed(2)}</span>
          </div>
          <div className="balance-action">
            <span className="text-[10px] uppercase tracking-wider text-white/75">{days}-day total</span>
            <span className="font-mono text-sm font-bold text-white">${calc.total.toFixed(2)}</span>
          </div>
          <div className="balance-action col-span-2">
            <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/75">
              <Coins className="h-3.5 w-3.5" /> Projected value at term end
            </span>
            <span className="font-mono text-lg font-bold text-brand-bright">${calc.payout.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );

  return embedded ? body : <div className="container-x py-12">{body}</div>;
}
