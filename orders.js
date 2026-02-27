import { uid } from "./storage.js";
import { escapeHtml, formatMoney, displayFromInr } from "./ui.js";

export class Order {
  constructor({ id, symbol, side, qty, priceInr, valueInr, at }) {
    this.id = id;
    this.symbol = symbol;
    this.side = side; // BUY | SELL
    this.qty = qty;
    this.priceInr = priceInr;
    this.valueInr = valueInr;
    this.at = at;
  }

  static create({ symbol, side, qty, priceInr }) {
    const q = Number(qty);
    const p = Number(priceInr);
    const safeQty = Number.isFinite(q) && q > 0 ? q : 0;
    const safePrice = Number.isFinite(p) && p > 0 ? p : 0;
    return new Order({
      id: uid("ord"),
      symbol,
      side,
      qty: safeQty,
      priceInr: safePrice,
      valueInr: safeQty * safePrice,
      at: new Date().toISOString(),
    });
  }
}

export function renderOrdersPage({ user, displayCurrency = "INR", stockNameBySymbol }) {
  const orders = Array.isArray(user?.orders) ? user.orders : [];
  const rows = orders
    .slice()
    .reverse()
    .map((o) => {
      const sideColor = o.side === "SELL" ? "text-rose-200 bg-rose-950/40 border-rose-900/30" : "text-emerald-200 bg-emerald-950/35 border-emerald-900/30";
      const pxDisp = displayFromInr(o.priceInr, displayCurrency);
      const valDisp = displayFromInr(o.valueInr, displayCurrency);
      const name = typeof stockNameBySymbol === "function" ? stockNameBySymbol(o.symbol) : o.symbol;
      return `
        <div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="truncate text-sm font-semibold">${escapeHtml(name)}</div>
              <div class="mt-1 text-xs text-slate-400">${escapeHtml(o.symbol)} · ${new Date(o.at).toLocaleString()}</div>
            </div>
            <div class="flex items-center gap-2">
              <span class="rounded-full border px-2.5 py-1 text-xs font-bold ${sideColor}">${escapeHtml(o.side)}</span>
              <div class="text-right">
                <div class="text-sm font-bold">${formatMoney(valDisp, displayCurrency)}</div>
                <div class="text-xs text-slate-400">${o.qty.toFixed(4)} @ ${formatMoney(pxDisp, displayCurrency)}</div>
              </div>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <div class="flex items-start justify-between gap-4">
      <div>
        <div class="text-2xl font-bold">Orders</div>
        <div class="mt-1 text-sm text-slate-400">Your buy/sell history (demo).</div>
      </div>
    </div>

    <div class="mt-6 grid gap-3">
      ${
        orders.length
          ? rows
          : `<div class="rounded-2xl border border-slate-800/70 bg-slate-900/20 p-10 text-center text-slate-300">
              <div class="text-4xl">🧾</div>
              <div class="mt-3 text-sm font-semibold">No orders yet</div>
              <div class="mt-1 text-xs text-slate-400">Buy or sell from any stock page.</div>
            </div>`
      }
    </div>
  `;
}

